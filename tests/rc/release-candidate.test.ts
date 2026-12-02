// Category: LOCAL RELEASE-CANDIDATE VERIFICATION (AGI-L1-008). Real local Supabase (Auth + Storage), real PostgreSQL,
// real Next.js production server, three synthetic founders and 1,000+ synthetic opportunity masters.
// Latencies are LOCAL (same machine, no network, warm); they are not hosted measurements.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { revokeAccount } from "@/server/auth/membership";
import { supabaseProviderAdmin } from "@/server/auth/supabase-provider";
import { createApplication } from "@/server/data/applications";
import { ConflictError, ValidationError } from "@/server/data/common";
import { assessOpportunity, getOpportunity, listOpportunities } from "@/server/data/opportunities";
import { saveProfile } from "@/server/data/profile";
import { completeUpload, createSource, requestUpload } from "@/server/data/sources";
import { backupObjects, restoreObjects } from "@/server/storage/mirror";
import { supabaseObjectStore, type ObjectStore } from "@/server/storage/object-store";
import { createFounderSession, type FounderSession } from "../support/founder-session";
import { localSupabase, type LocalSupabase } from "../support/local-supabase";
import { seedSynthetic, type SeedSummary } from "../support/synthetic-seed";
import { createTestDb, type TestDb } from "../support/test-db";

const PORT = 3301;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const run = Date.now().toString(36);
const results: Record<string, unknown> = { run, startedAt: new Date().toISOString(), node: process.version, platform: `${process.platform} ${process.arch}` };
let env: LocalSupabase;
let db: TestDb;
let server: ChildProcess;
let store: ObjectStore;
const founders: FounderSession[] = [];
let seed: SeedSummary;
let work: string;
const attachments: { id: string; sha256: string; key: string }[] = [];
const extraDbs: string[] = [];

const cookie = (f: FounderSession) => f.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
/** Page text without React's text-node separators (`<!-- -->`), so "296 opportunities" can be matched. */
const text = async (res: Response) => (await res.text()).replaceAll("<!-- -->", "");
const get = (path: string, f?: FounderSession) => fetch(`${ORIGIN}${path}`, { redirect: "manual", headers: f ? { cookie: cookie(f) } : {} });
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.ceil((p / 100) * xs.length) - 1)]!;
const bin = (name: string) => (process.env.PG_BIN ? join(process.env.PG_BIN, process.platform === "win32" ? `${name}.exe` : name) : name);
function pg(name: string, args: string[]) {
  const r = spawnSync(bin(name), args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${name} exited ${r.status}: ${r.stderr}`);
}

beforeAll(async () => {
  env = localSupabase();
  process.env.TEST_DATABASE_ADMIN_URL ??= env.dbUrl;
  db = await createTestDb();
  work = mkdtempSync(join(tmpdir(), "agi-rc-"));
  store = supabaseObjectStore({ url: env.url, secretKey: env.secretKey });
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(PORT), "--hostname", "127.0.0.1"], {
    stdio: "ignore",
    env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", SUPABASE_URL: env.url, SUPABASE_PUBLISHABLE_KEY: env.publishableKey, SUPABASE_SECRET_KEY: env.secretKey, DATABASE_URL: db.runtimeUrl, APP_ORIGIN: ORIGIN, TRUSTED_CLIENT_IP_HEADER: "x-test-client-ip" },
  });
  for (let i = 0; i < 160; i++) {
    try { await fetch(`${ORIGIN}/`); break; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  // Three founders through the real invitation, email confirmation, password and TOTP flow (local Supabase + Mailpit).
  for (let i = 1; i <= 3; i++) founders.push(await createFounderSession(env, db.runtime, { email: `agi-rc-${i}-${run}@example.test`, appOrigin: ORIGIN }));
  const t0 = Date.now();
  seed = await seedSynthetic(db.owner, founders.map((f) => f.accountId), { masters: 1000 });
  results.seed = { ...seed, ms: Date.now() - t0 };
  // A few real private files through the real upload path.
  for (let i = 0; i < 5; i++) {
    const { id: sourceId } = await createSource(db.runtime, founders[0]!.accountId, { title: `Synthetic RC file source ${i}`, text: "synthetic" });
    const content = new TextEncoder().encode(`name,amount\nSynthetic RC ${i},${i * 1000}\n`);
    const t = await requestUpload(db.runtime, store, founders[0]!.accountId, { sourceId, fileName: `rc-${i}.csv`, size: content.byteLength });
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", new Blob([content], { type: t.mediaType }), "f");
    const put = await fetch(t.uploadUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
    if (!put.ok) throw new Error("upload failed");
    await completeUpload(db.runtime, store, founders[0]!.accountId, { attachmentId: t.attachmentId });
    const [row] = await db.owner<{ sha256: string; storage_key: string }[]>`select sha256, storage_key from agi.attachment where id = ${t.attachmentId}`;
    attachments.push({ id: t.attachmentId, sha256: row!.sha256, key: row!.storage_key });
  }
});

afterAll(async () => {
  results.finishedAt = new Date().toISOString();
  const out = process.env.RC_OUT ?? join(tmpdir(), "agi-rc-results.json");
  writeFileSync(out, JSON.stringify(results, null, 2));
  console.log(`release-candidate results written to ${out}`);
  server?.kill();
  for (const a of attachments) await store?.remove(a.key).catch(() => undefined);
  const admin = postgres(db.adminUrl, { max: 1, onnotice: () => {} });
  for (const name of extraDbs) await admin.unsafe(`drop database if exists ${name} with (force)`).catch(() => undefined);
  await admin.end();
  rmSync(work, { recursive: true, force: true });
  await db?.drop();
});

describe("capacity", () => {
  it("holds at least 1,000 masters and 1,000 cycles with related intelligence", async () => {
    const [c] = await db.owner<Record<string, number>[]>`
      select (select count(*) from agi.opportunity_master)::int masters, (select count(*) from agi.program_cycle)::int cycles,
             (select count(*) from agi.calendar_event)::int events, (select count(*) from agi.evidence)::int evidence,
             (select count(*) from agi.record_revision)::int revisions, pg_database_size(current_database())::int8::text as bytes`;
    results.capacity = c;
    expect(c!.masters).toBeGreaterThanOrEqual(1000);
    expect(c!.cycles).toBeGreaterThanOrEqual(1000);
  });
});

describe("search and filtering at capacity", () => {
  it("returns counts identical to independent SQL counts, with bounded pages", async () => {
    const checks: [Record<string, string>, string][] = [
      [{}, "select count(*) from agi.program_cycle where archived_at is null"],
      [{ eligibility: "eligible" }, "select count(*) from agi.program_cycle where archived_at is null and eligibility = 'eligible'"],
      [{ country: "ET" }, "select count(*) from agi.program_cycle c where archived_at is null and exists (select 1 from agi.cycle_geography g where g.cycle_id = c.id and g.include and g.country_code = 'ET')"],
      [{ stage: "seed" }, "select count(*) from agi.program_cycle where archived_at is null and 'seed' = any(eligible_stages)"],
      [{ priority: "high", verification: "verified" }, "select count(*) from agi.program_cycle where archived_at is null and priority = 'high' and verification = 'verified'"],
      [{ q: "Programme 01" }, "select count(*) from agi.program_cycle c join agi.opportunity_master m on m.id = c.master_id left join agi.organization o on o.id = m.organizer_id where c.archived_at is null and (m.name ilike '%Programme 01%' or c.cycle_label ilike '%Programme 01%' or o.name ilike '%Programme 01%')"],
      [{ application: "none" }, "select count(*) from agi.program_cycle c where archived_at is null and not exists (select 1 from agi.application a where a.cycle_id = c.id and a.archived_at is null)"],
    ];
    const counts: Record<string, number> = {};
    for (const [filter, query] of checks) {
      const [{ count }] = (await db.owner.unsafe(query)) as unknown as [{ count: string }];
      const list = await listOpportunities(db.runtime, filter, founders[0]!.accountId);
      expect(list.total, JSON.stringify(filter)).toBe(Number(count));
      expect(list.rows.length).toBeLessThanOrEqual(25);
      counts[JSON.stringify(filter)] = list.total;
    }
    // The page shows the same number as the database.
    const body = await text(await get("/opportunities?eligibility=eligible", founders[0]));
    expect(body).toContain(`${counts['{"eligibility":"eligible"}']} opportunities`);
    results.filterCounts = counts;
  });
});

describe("measured local performance (warm, three concurrent founders)", () => {
  it("keeps p95 for list and search pages within the 2 s NFR-02 target", async () => {
    const [{ id: cycle }] = (await db.owner`select id from agi.program_cycle order by id limit 1`) as unknown as [{ id: string }];
    const endpoints: [string, string, boolean][] = [
      ["library", "/opportunities", true],
      ["library filtered", "/opportunities?eligibility=eligible&country=ET&deadline=90", true],
      ["library text search", "/opportunities?q=Programme%2005", true],
      ["cross-directory search", "/search?q=Synthetic%20Programme%2001", true],
      ["investors list", "/investors?q=Investor", true],
      ["sources list", "/sources", true],
      ["watchlist", "/watchlist", true],
      ["applications list", "/applications", true],
      ["opportunity detail", `/opportunities/${cycle}`, false],
      ["calendar", "/calendar", false],
      ["dashboard", "/dashboard", false],
    ];
    const perf: Record<string, { n: number; p50: number; p95: number; max: number; target: string }> = {};
    for (const [name, path, isList] of endpoints) {
      for (const f of founders) for (let w = 0; w < 2; w++) await (await get(path, f)).text(); // warm-up
      const samples: number[] = [];
      await Promise.all(founders.map(async (f) => {
        for (let i = 0; i < 15; i++) {
          const t = performance.now();
          const res = await get(path, f);
          await res.text();
          expect(res.status, `${name} as ${f.email}`).toBe(200);
          samples.push(performance.now() - t);
        }
      }));
      perf[name] = { n: samples.length, p50: Math.round(pct(samples, 50)), p95: Math.round(pct(samples, 95)), max: Math.round(Math.max(...samples)), target: isList ? "p95 ≤ 2000 ms (NFR-02)" : "recorded" };
      if (isList) expect(perf[name]!.p95, `${name} p95`).toBeLessThanOrEqual(2000);
    }
    results.performance = perf;
    console.table(perf);
  });
});

describe("cross-founder isolation through the real server", () => {
  it("never shows one founder's private notes or watchlist to another", async () => {
    const [a, b] = founders as [FounderSession, FounderSession];
    const [row] = await db.owner.begin(async (tx) => {
      await tx`select set_config('agi.account_id', ${a.accountId}, true)`;
      return tx<{ cycle_id: string; body: string }[]>`select cycle_id, body from agi.note where author_id = ${a.accountId} and visibility = 'private' limit 1`;
    });
    const asB = await text(await get(`/opportunities/${row!.cycle_id}`, b));
    const asA = await text(await get(`/opportunities/${row!.cycle_id}`, a));
    expect(asA).toContain(row!.body);
    expect(asB).not.toContain(row!.body);
    const [w] = await db.owner.begin(async (tx) => {
      await tx`select set_config('agi.account_id', ${a.accountId}, true)`;
      return tx<{ name: string }[]>`select m.name from agi.watchlist_entry w join agi.program_cycle c on c.id = w.cycle_id join agi.opportunity_master m on m.id = c.master_id
        where w.account_id = ${a.accountId} and not exists (select 1 from agi.watchlist_entry x where x.cycle_id = w.cycle_id and x.account_id <> ${a.accountId}) limit 1`;
    });
    const q = encodeURIComponent(w!.name);
    // The tx above runs as the owner with FORCE RLS, so "not exists" only saw A's rows; confirm with each founder's page.
    const listA = await text(await get(`/watchlist?q=${q}`, a));
    expect(listA).toMatch(/[1-9]\d* opportunit(y|ies) on your watchlist/);
    const bRows = await listOpportunities(db.runtime, { q: w!.name, watch: "1" }, b.accountId);
    const listB = await text(await get(`/watchlist?q=${q}`, b));
    expect(listB).toContain(`${bRows.total} ${bRows.total === 1 ? "opportunity" : "opportunities"} on your watchlist`);
  });
});

describe("file authorization", () => {
  it("serves private files only to founders, through links valid for at most 60 seconds", async () => {
    const f = attachments[0]!;
    expect((await get(`/api/v1/attachments/${f.id}`)).status).toBe(401);
    const res = await get(`/api/v1/attachments/${f.id}`, founders[1]);
    expect(res.status).toBe(303);
    const loc = res.headers.get("location")!;
    const token = new URL(loc).searchParams.get("token")!;
    const claims = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as { iat: number; exp: number };
    expect(claims.exp - claims.iat).toBeLessThanOrEqual(60);
    const bytes = new Uint8Array(await (await fetch(loc)).arrayBuffer());
    const hash = Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
    expect(hash).toBe(f.sha256);
  });
});

describe("concurrent editing", () => {
  it("lets exactly one of three simultaneous conflicting edits win", async () => {
    const [{ id }] = (await db.owner`select id from agi.program_cycle order by id offset 7 limit 1`) as unknown as [{ id: string }];
    const v = (await getOpportunity(db.runtime, id))!.cycle.version;
    const outcomes = await Promise.allSettled(founders.map((f, i) =>
      assessOpportunity(db.newRuntimeClient(), f.accountId, { cycleId: id, version: v, priority: (["high", "medium", "low"] as const)[i], eligibility: "unknown", verification: "unverified" })));
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    expect(outcomes.filter((o) => o.status === "rejected" && o.reason instanceof ConflictError)).toHaveLength(2);

    const [{ id: free }] = (await db.owner`select c.id from agi.program_cycle c where not exists (select 1 from agi.application a where a.cycle_id = c.id) and c.archived_at is null limit 1`) as unknown as [{ id: string }];
    const apps = await Promise.allSettled(founders.map((f) => createApplication(db.newRuntimeClient(), f.accountId, { cycleId: free })));
    expect(apps.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    expect(apps.filter((o) => o.status === "rejected" && o.reason instanceof ValidationError)).toHaveLength(2);

    const profiles = await Promise.allSettled(founders.map((f, i) => saveProfile(db.newRuntimeClient(), f.accountId, { basedOn: 0, legalName: `Synthetic Racer ${i}` })));
    expect(profiles.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    results.concurrency = { assessment: "1 of 3 succeeded", application: "1 of 3 succeeded", profile: "1 of 3 succeeded" };
  });
});

describe("backup and restoration (database and objects)", () => {
  it("restores the full database exactly, and migrations remain compatible", async () => {
    const tables = (await db.owner<{ t: string }[]>`select relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'agi' and c.relkind = 'r' order by 1`).map((r) => r.t);
    const fingerprint = async (sql: postgres.Sql) => {
      const out: Record<string, string> = {};
      for (const t of tables) {
        const [row] = await sql.unsafe(`select count(*)::int n, md5(coalesce(string_agg(t::text, '|' order by t::text), '')) h from agi.${t} t`);
        out[t] = `${row!.n}:${row!.h}`;
      }
      return out;
    };
    // Fingerprints run as the owner; FORCE-RLS tables (notes, watchlist) need each founder in turn, so compare counts per founder separately.
    const before = await fingerprint(db.owner);
    const file = join(work, "rc.dump");
    let t = Date.now();
    pg("pg_dump", ["--format=custom", "--file", file, "--dbname", db.ownerUrl]);
    const dumpMs = Date.now() - t;
    const name = `agi_rc_${randomBytes(5).toString("hex")}`;
    extraDbs.push(name);
    const admin = postgres(db.adminUrl, { max: 1, onnotice: () => {} });
    await admin.unsafe(`create database ${name}`);
    await admin.end();
    const url = new URL(db.ownerUrl);
    url.pathname = `/${name}`;
    t = Date.now();
    pg("pg_restore", ["--exit-on-error", "--dbname", url.toString(), file]);
    const restoreMs = Date.now() - t;
    const restored = postgres(url.toString(), { max: 2, onnotice: () => {} });
    try {
      expect(await fingerprint(restored)).toEqual(before);
      for (const f of founders) {
        const count = async (sql: postgres.Sql) => sql.begin(async (tx) => {
          await tx`select set_config('agi.account_id', ${f.accountId}, true)`;
          const [r] = await tx<{ n: number; w: number }[]>`select (select count(*) from agi.note)::int n, (select count(*) from agi.watchlist_entry)::int w`;
          return r;
        });
        expect(await count(restored)).toEqual(await count(db.owner));
      }
      // Migration compatibility: re-running the migrator on the restored database applies nothing new.
      const [m0] = await restored<{ n: number }[]>`select count(*)::int n from drizzle.__drizzle_migrations`;
      await migrate(drizzle(restored), { migrationsFolder: "drizzle" });
      const [m1] = await restored<{ n: number }[]>`select count(*)::int n from drizzle.__drizzle_migrations`;
      expect(m1!.n).toBe(m0!.n);
      // The least-privilege runtime works on the restored copy and sees the same library.
      const rtUrl = new URL(db.runtimeUrl);
      rtUrl.pathname = `/${name}`;
      const rt = postgres(rtUrl.toString(), { max: 1, onnotice: () => {} });
      try {
        expect((await listOpportunities(rt, {})).total).toBe((await listOpportunities(db.runtime, {})).total);
        await expect(rt`delete from agi.program_cycle`).rejects.toMatchObject({ code: "42501" });
      } finally {
        await rt.end();
      }
    } finally {
      await restored.end();
    }
    results.databaseBackup = { bytes: statSync(file).size, dumpMs, restoreMs, tables: tables.length, migrations: "unchanged after re-run" };
  });

  it("restores deleted storage objects from a verified backup", async () => {
    const dir = join(work, "objects");
    let t = Date.now();
    const manifest = await backupObjects(db.owner, store, dir);
    const backupMs = Date.now() - t;
    expect(manifest).toHaveLength(attachments.length);
    for (const a of attachments) await store.remove(a.key); // simulate loss (synthetic objects only)
    expect(await store.read(attachments[0]!.key)).toBeNull();
    t = Date.now();
    const r = await restoreObjects(store, dir);
    const restoreMs = Date.now() - t;
    expect(r).toEqual({ restored: attachments.length, present: 0 });
    expect(await restoreObjects(store, dir)).toEqual({ restored: 0, present: attachments.length }); // idempotent, no overwrite
    const res = await get(`/api/v1/attachments/${attachments[2]!.id}`, founders[0]);
    const bytes = new Uint8Array(await (await fetch(res.headers.get("location")!)).arrayBuffer());
    expect(Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex")).toBe(attachments[2]!.sha256);
    results.objectBackup = { objects: manifest.length, backupMs, restoreMs };
  });
});

describe("revocation", () => {
  it("denies a revoked founder immediately on pages and the API", async () => {
    const c = founders[2]!;
    expect((await get("/api/v1/session", c)).status).toBe(200);
    const admin = supabaseProviderAdmin({ url: env.url, secretKey: env.secretKey, publishableKey: env.publishableKey, appOrigin: ORIGIN });
    const r = await revokeAccount(db.runtime, admin, { accountId: c.accountId, actor: { kind: "operator" } });
    expect(r.providerBanned).toBe(true);
    expect((await get("/api/v1/session", c)).status).toBe(401);
    const page = await get("/dashboard", c);
    expect([302, 303, 307]).toContain(page.status);
    expect(page.headers.get("location") ?? "").not.toContain("/dashboard?");
    results.revocation = "immediate (API 401, page redirected)";
  });
});
