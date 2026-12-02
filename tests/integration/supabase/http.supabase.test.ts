// Category: REAL local Supabase + REAL PostgreSQL + REAL Next.js production server (requires `pnpm build`).
// Exercises the HTTP boundary: proxy, server guards, cookies, redirects, Server Action origin checks.
import { spawn, type ChildProcess } from "node:child_process";
import { createServerClient } from "@supabase/ssr";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { endCurrentSession } from "@/server/auth/access";
import { createInvitation, redeemInvitation, revokeAccount } from "@/server/auth/membership";
import { supabaseProviderAdmin, supabaseSessionProvider } from "@/server/auth/supabase-provider";
import { awaitEmailLink, localSupabase, type LocalSupabase } from "../../support/local-supabase";
import { createTestDb, type TestDb } from "../../support/test-db";
import { totp } from "../../support/totp";

const PORT = 3107;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PW = "Synthetic-Passw0rd";
const run = Date.now().toString(36);
let env: LocalSupabase;
let db: TestDb;
let server: ChildProcess;

const admin = () => supabaseProviderAdmin({ url: env.url, secretKey: env.secretKey, publishableKey: env.publishableKey, appOrigin: ORIGIN });

beforeAll(async () => {
  env = localSupabase();
  process.env.TEST_DATABASE_ADMIN_URL ??= env.dbUrl;
  db = await createTestDb();
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(PORT), "--hostname", "127.0.0.1"], {
    stdio: "ignore",
    env: {
      ...process.env,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      SUPABASE_URL: env.url,
      SUPABASE_PUBLISHABLE_KEY: env.publishableKey,
      SUPABASE_SECRET_KEY: env.secretKey,
      DATABASE_URL: db.runtimeUrl,
      APP_ORIGIN: ORIGIN,
      TRUSTED_CLIENT_IP_HEADER: "x-test-client-ip",
    },
  });
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(`${ORIGIN}/`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error("next start did not come up");
});

afterAll(async () => {
  server?.kill();
  await db?.drop();
});

beforeEach(async () => {
  await db.owner.unsafe(`
    update agi.seat_reservation set state = 'available', invitation_id = null, account_id = null, expires_at = null;
    delete from agi.session_activity; delete from agi.invitation; delete from agi.account;`);
});

/** A browser-like cookie jar driven by the same @supabase/ssr client the app uses. */
function browser() {
  const jar = new Map<string, string>();
  const client = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const cookie = () => [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
  const get = (path: string, headers: Record<string, string> = {}) => fetch(`${ORIGIN}${path}`, { redirect: "manual", headers: { cookie: cookie(), ...headers } });
  return { client, jar, cookie, get };
}

const location = (res: Response) => {
  const l = res.headers.get("location");
  if (!l) return null;
  const u = new URL(l, ORIGIN);
  return `${u.pathname}${u.search}`;
};

async function founder(tag: string, opts: { mfa: boolean }) {
  const email = `agi-http-${tag}-${run}@example.test`;
  const inv = await createInvitation(db.runtime, { email, issuer: { kind: "operator" } });
  const res = await redeemInvitation(db.runtime, admin(), { token: inv.token, password: PW });
  if (!res.ok) throw new Error(res.reason);
  const b = browser();
  const tokenHash = await awaitEmailLink(env, email, "email");
  expect((await b.client.auth.verifyOtp({ type: "email", token_hash: tokenHash })).error).toBeNull();
  await b.client.auth.signOut({ scope: "local" });
  expect((await b.client.auth.signInWithPassword({ email, password: PW })).error).toBeNull();
  if (opts.mfa) {
    const { data } = await b.client.auth.mfa.enroll({ factorType: "totp", friendlyName: "http" });
    expect((await b.client.auth.mfa.challengeAndVerify({ factorId: data!.id, code: totp(data!.totp.secret) })).error).toBeNull();
  }
  return { ...b, email, accountId: res.accountId };
}

describe("HTTP boundary (real server, real local Supabase)", () => {
  it("redirects unauthenticated page requests to sign-in and rejects API requests with 401", async () => {
    const b = browser();
    expect(location(await b.get("/dashboard"))).toBe("/sign-in?next=%2Fdashboard");
    expect(location(await b.get("/some/future/module"))).toBe("/sign-in?next=%2Fsome%2Ffuture%2Fmodule");
    const api = await b.get("/api/v1/session");
    expect(api.status).toBe(401);
    expect(api.headers.get("cache-control")).toContain("no-store");
  });

  it("ignores malicious post-sign-in redirect targets", async () => {
    const html = await (await browser().get("/sign-in?next=https%3A%2F%2Fevil.example%2Fsteal")).text();
    expect(html).toContain('name="next" value="/dashboard"');
    expect(html).toContain('{\\"next\\":\\"/dashboard\\"}'); // the form component receives only the sanitized target
    // Next.js echoes the requested URL (JSON-escaped) in its payload; no redirect value or link may use it.
    expect(html).not.toMatch(/(value|href|action)="[^"]*evil\.example/);
    expect(html).not.toMatch(/\\"next\\":\\"[^"]*evil/);
  });

  it("grants a fully assured founder access to the page and API, with no-store responses", async () => {
    const f = await founder("full", { mfa: true });
    const page = await f.get("/dashboard");
    expect(page.status).toBe(200);
    expect(page.headers.get("cache-control")).toContain("no-store");
    expect(await page.text()).toContain("Dashboard");
    const api = await f.get("/api/v1/session");
    expect(api.status).toBe(200);
    expect((await api.json()).account_id).toBe(f.accountId);
  });

  it("sends an aal1 founder to MFA enrollment, and headers cannot claim a higher assurance level", async () => {
    const f = await founder("aal1", { mfa: false });
    expect(location(await f.get("/dashboard", { "x-agi-aal": "aal2", "x-user-role": "founder" }))).toBe("/mfa/enroll?next=%2Fdashboard");
    expect((await f.get("/api/v1/session")).status).toBe(403);
    expect((await f.get("/mfa/enroll")).status).toBe(200);
  });

  it("denies a provider user who has no AGI membership", async () => {
    const email = `agi-http-outsider-${run}@example.test`;
    const created = await admin().upsertFounderUser(email, PW, async () => true);
    const raw = (await import("@supabase/supabase-js")).createClient(env.url, env.secretKey, { auth: { persistSession: false } });
    await raw.auth.admin.updateUserById(created.subject, { email_confirm: true });
    const b = browser();
    expect((await b.client.auth.signInWithPassword({ email, password: PW })).error).toBeNull();
    expect(location(await b.get("/dashboard"))).toBe("/access?reason=unauthorized");
    expect((await b.get("/api/v1/session")).status).toBe(403);
  });

  it("denies a revoked founder on the next request (provider ban applied)", async () => {
    const keeper = await founder("keeper", { mfa: true });
    const f = await founder("revoked", { mfa: true });
    expect((await f.get("/dashboard")).status).toBe(200);
    expect((await revokeAccount(db.runtime, admin(), { accountId: f.accountId, actor: { kind: "account", accountId: keeper.accountId } })).providerBanned).toBe(true);
    // The provider rejects the banned session, so the proxy denies before the page guard runs.
    expect(["/access?reason=revoked", "/sign-in?next=%2Fdashboard"]).toContain(location(await f.get("/dashboard")));
    expect([401, 403]).toContain((await f.get("/api/v1/session")).status);
  });

  it("denies a revoked founder from database state alone while the provider token is still valid", async () => {
    const keeper = await founder("keeper2", { mfa: true });
    const f = await founder("revoked2", { mfa: true });
    expect((await f.get("/dashboard")).status).toBe(200);
    // Fault injection on the real provider: the ban step fails, so the provider session stays valid.
    const banFails = { ...admin(), banUser: async () => { throw new Error("simulated ban failure"); } };
    expect((await revokeAccount(db.runtime, banFails, { accountId: f.accountId, actor: { kind: "account", accountId: keeper.accountId } })).providerBanned).toBe(false);
    expect(location(await f.get("/dashboard"))).toBe("/access?reason=revoked");
    expect((await f.get("/api/v1/session")).status).toBe(403);
  });

  it("denies a signed-out session even if its cookies are replayed", async () => {
    const f = await founder("signout", { mfa: true });
    expect((await f.get("/dashboard")).status).toBe(200);
    const replayCookie = f.cookie();
    await endCurrentSession(db.runtime, supabaseSessionProvider(f.client));
    const replay = await fetch(`${ORIGIN}/dashboard`, { redirect: "manual", headers: { cookie: replayCookie } });
    expect([`/access?reason=session-expired`, "/sign-in?next=%2Fdashboard"]).toContain(location(replay));
  });

  it("rejects a cross-origin Server Action (CSRF) without performing the action", async () => {
    const page = await (await browser().get("/sign-in")).text();
    const actionId = page.match(/\$ACTION_ID_([0-9a-f]{40,})/)?.[1] ?? page.match(/&quot;id&quot;:&quot;([0-9a-f]{40,})&quot;/)?.[1] ?? page.match(/"id":"([0-9a-f]{40,})"/)?.[1];
    expect(actionId, "server action id should be discoverable in the form").toBeTruthy();
    const before = await db.owner`select count(*)::int as n from agi.audit_event where action = 'auth.sign_in'`;
    const form = new FormData();
    form.set("email", "victim@example.test");
    form.set("password", "irrelevant-Passw0rd");
    form.set("next", "/dashboard");
    const res = await fetch(`${ORIGIN}/sign-in`, { method: "POST", redirect: "manual", body: form, headers: { "Next-Action": actionId!, Origin: "https://evil.example" } });
    expect(res.status).not.toBe(303);
    const after = await db.owner`select count(*)::int as n from agi.audit_event where action = 'auth.sign_in'`;
    expect(after[0]!.n).toBe(before[0]!.n);
  });
});
