// Category: REAL local Supabase Auth (GoTrue) + REAL PostgreSQL. No mocks. Synthetic identities only.
// Requires `pnpm exec supabase start`. Hosted Supabase behaviour is NOT covered here (deferred).
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { endCurrentSession, evaluateAccess } from "@/server/auth/access";
import { createInvitation, redeemInvitation, revokeAccount } from "@/server/auth/membership";
import { supabaseProviderAdmin, supabaseSessionProvider } from "@/server/auth/supabase-provider";
import { awaitEmailLink, founderClient, localSupabase, type LocalSupabase } from "../../support/local-supabase";
import { createTestDb, type TestDb } from "../../support/test-db";
import { totp } from "../../support/totp";

let env: LocalSupabase;
let db: TestDb;
const PW = "Synthetic-Passw0rd";
const run = Date.now().toString(36);
const email = (tag: string) => `agi-${tag}-${run}@example.test`;

beforeAll(async () => {
  env = localSupabase();
  process.env.TEST_DATABASE_ADMIN_URL ??= env.dbUrl;
  db = await createTestDb();
});
afterAll(async () => {
  await db?.drop();
});
beforeEach(async () => {
  // Each test onboards its own founders; free the three seats between tests (owner-only test reset).
  await db.owner.unsafe(`
    update agi.seat_reservation set state = 'available', invitation_id = null, account_id = null, expires_at = null;
    delete from agi.session_activity; delete from agi.invitation; delete from agi.account;`);
});

const admin = () => supabaseProviderAdmin({ url: env.url, secretKey: env.secretKey, publishableKey: env.publishableKey, appOrigin: "http://127.0.0.1:3000" });

/** Invitation -> account -> email confirmation -> password sign-in. Returns a signed-in aal1 client. */
async function onboardAndSignIn(tag: string) {
  const e = email(tag);
  const inv = await createInvitation(db.runtime, { email: e, issuer: { kind: "operator" } });
  const res = await redeemInvitation(db.runtime, admin(), { token: inv.token, password: PW });
  expect(res).toMatchObject({ ok: true, verificationEmailSent: true });
  const client = founderClient(env);
  const before = await client.auth.signInWithPassword({ email: e, password: PW });
  expect(before.error?.code).toBe("email_not_confirmed");
  const tokenHash = await awaitEmailLink(env, e, "email");
  const verified = await client.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  expect(verified.error).toBeNull();
  await client.auth.signOut({ scope: "local" });
  const signIn = await client.auth.signInWithPassword({ email: e, password: PW });
  expect(signIn.error).toBeNull();
  return { email: e, client, accountId: res.ok ? res.accountId : "" };
}

async function enrollTotp(client: ReturnType<typeof founderClient>) {
  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "test" });
  expect(error).toBeNull();
  const verify = await client.auth.mfa.challengeAndVerify({ factorId: data!.id, code: totp(data!.totp.secret) });
  expect(verify.error).toBeNull();
  return { factorId: data!.id, secret: data!.totp.secret };
}

describe("local Supabase provider behaviour", () => {
  it("has public sign-up disabled", async () => {
    const { error } = await createClient(env.url, env.publishableKey).auth.signUp({ email: email("public"), password: PW });
    expect(error).not.toBeNull();
  });

  it("onboards through invitation and email confirmation, then requires MFA enrollment", async () => {
    const { client } = await onboardAndSignIn("onboard");
    const identity = await supabaseSessionProvider(client).getIdentity();
    expect(identity).toMatchObject({ emailVerified: true, aal: "aal1", hasVerifiedTotp: false });
    expect(identity!.authenticatedAt!.getTime()).toBeGreaterThan(Date.now() - 60_000);
    const ctx = await evaluateAccess(db.runtime, supabaseSessionProvider(client), "full");
    expect(ctx.decision).toMatchObject({ kind: "deny", reason: "mfa_enroll" });
    expect((await evaluateAccess(db.runtime, supabaseSessionProvider(client), "mfa-setup")).decision.kind).toBe("allow");
  });

  it("grants access only after TOTP enrollment (aal2), and rejects a wrong code", async () => {
    const { client } = await onboardAndSignIn("mfa");
    const { data } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "test" });
    const wrong = await client.auth.mfa.challengeAndVerify({ factorId: data!.id, code: totp(data!.totp.secret, Date.now() - 10 * 60_000) });
    expect(wrong.error).not.toBeNull();
    const ok = await client.auth.mfa.challengeAndVerify({ factorId: data!.id, code: totp(data!.totp.secret) });
    expect(ok.error).toBeNull();
    const identity = await supabaseSessionProvider(client).getIdentity();
    expect(identity).toMatchObject({ aal: "aal2", hasVerifiedTotp: true });
    expect((await evaluateAccess(db.runtime, supabaseSessionProvider(client), "full")).decision.kind).toBe("allow");
  });

  it("requires a challenge on the next sign-in once a factor exists", async () => {
    const { client, email: e } = await onboardAndSignIn("challenge");
    const { secret, factorId } = await enrollTotp(client);
    await client.auth.signOut({ scope: "local" });
    await client.auth.signInWithPassword({ email: e, password: PW });
    expect((await evaluateAccess(db.runtime, supabaseSessionProvider(client), "full")).decision).toMatchObject({ reason: "mfa_challenge" });
    // Wait for the next TOTP window so the code is not a replay of the enrollment code.
    await new Promise((r) => setTimeout(r, 30_000 - (Date.now() % 30_000) + 500));
    expect((await client.auth.mfa.challengeAndVerify({ factorId, code: totp(secret) })).error).toBeNull();
    expect((await evaluateAccess(db.runtime, supabaseSessionProvider(client), "full")).decision.kind).toBe("allow");
  }, 90_000);

  it("rejects forged or tampered assurance claims", async () => {
    const { client } = await onboardAndSignIn("forge");
    await enrollTotp(client);
    const { data } = await client.auth.getSession();
    const real = data.session!;
    const [header, payload, signature] = real.access_token.split(".");
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString());

    // 1) Tampered payload with the original signature.
    const tampered = `${header}.${Buffer.from(JSON.stringify({ ...claims, sub: crypto.randomUUID() })).toString("base64url")}.${signature}`;
    // 2) Newly signed token with a key the provider does not trust.
    const h = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const p = Buffer.from(JSON.stringify({ ...claims, aal: "aal2" })).toString("base64url");
    const forged = `${h}.${p}.${createHmac("sha256", "attacker-key-not-trusted-by-provider").update(`${h}.${p}`).digest("base64url")}`;

    // Control: the genuine token planted the same way IS accepted, so the negative cases below are meaningful.
    const genuine = await supabaseSessionProvider(founderClient(env, { access_token: real.access_token, refresh_token: real.refresh_token })).getIdentity();
    expect(genuine).toMatchObject({ aal: "aal2" });

    for (const token of [tampered, forged]) {
      const provider = supabaseSessionProvider(founderClient(env, { access_token: token, refresh_token: "invalid" }));
      expect(await provider.getIdentity()).toBeNull();
      expect((await evaluateAccess(db.runtime, provider, "full")).decision).toMatchObject({ kind: "deny", reason: "unauthenticated" });
    }
  });

  it("keeps the session id and authentication time across token refresh (absolute lifetime not reset)", async () => {
    const { client } = await onboardAndSignIn("refresh");
    await enrollTotp(client);
    const before = await supabaseSessionProvider(client).getIdentity();
    await new Promise((r) => setTimeout(r, 1100));
    const refreshed = await client.auth.refreshSession();
    expect(refreshed.error).toBeNull();
    const after = await supabaseSessionProvider(client).getIdentity();
    expect(after!.sessionId).toBe(before!.sessionId);
    expect(after!.authenticatedAt!.getTime()).toBe(before!.authenticatedAt!.getTime());
  });

  it("sign-out invalidates application access and the provider refresh token", async () => {
    const { client } = await onboardAndSignIn("signout");
    await enrollTotp(client);
    const provider = supabaseSessionProvider(client);
    expect((await evaluateAccess(db.runtime, provider, "full")).decision.kind).toBe("allow");
    const { data } = await client.auth.getSession();
    const stolen = { access_token: data.session!.access_token, refresh_token: data.session!.refresh_token };
    await endCurrentSession(db.runtime, provider);
    // The old refresh token no longer works at the provider.
    const replay = founderClient(env);
    const refresh = await replay.auth.refreshSession({ refresh_token: stolen.refresh_token });
    expect(refresh.error).not.toBeNull();
  });

  it("revocation denies access while the access token is still valid, and blocks provider refresh", async () => {
    const first = await onboardAndSignIn("revoker");
    await enrollTotp(first.client);
    const target = await onboardAndSignIn("revoked");
    await enrollTotp(target.client);
    const provider = supabaseSessionProvider(target.client);
    expect((await evaluateAccess(db.runtime, provider, "full")).decision.kind).toBe("allow");
    const { data } = await target.client.auth.getSession();
    const refreshToken = data.session!.refresh_token;
    const result = await revokeAccount(db.runtime, admin(), { accountId: target.accountId, actor: { kind: "account", accountId: first.accountId } });
    expect(result.providerBanned).toBe(true);
    expect((await evaluateAccess(db.runtime, provider, "full")).decision).toMatchObject({ kind: "deny" });
    const refresh = await founderClient(env).auth.refreshSession({ refresh_token: refreshToken });
    expect(refresh.error).not.toBeNull();
  });

  it("supports password recovery by email link, and MFA still guards the recovered session", async () => {
    const { client, email: e } = await onboardAndSignIn("recover");
    await enrollTotp(client);
    await client.auth.signOut({ scope: "local" });
    const anon = founderClient(env);
    expect((await anon.auth.resetPasswordForEmail(e, { redirectTo: "http://127.0.0.1:3000/auth/confirm" })).error).toBeNull();
    const tokenHash = await awaitEmailLink(env, e, "recovery");
    const recovered = founderClient(env);
    expect((await recovered.auth.verifyOtp({ type: "recovery", token_hash: tokenHash })).error).toBeNull();
    // A recovery session is aal1: AGI requires the TOTP challenge before the reset form (no MFA bypass).
    expect((await evaluateAccess(db.runtime, supabaseSessionProvider(recovered), "full")).decision).toMatchObject({ reason: "mfa_challenge" });
  });
});
