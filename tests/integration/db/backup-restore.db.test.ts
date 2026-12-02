// Category: REAL PostgreSQL. Local backup/restore drill on the real AGI schema (synthetic data only).
// Requires pg_dump/pg_restore whose major version is >= the server's (PG_BIN, or on PATH).
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createInvitation, redeemInvitation, revokeAccount } from "@/server/auth/membership";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { FakeProviderAdmin } from "../../support/fake-provider";
import { SYNTHETIC_PASSWORD } from "../../support/founder-session";
import { createTestDb, type TestDb } from "../../support/test-db";

const bin = (name: string) => (process.env.PG_BIN ? join(process.env.PG_BIN, process.platform === "win32" ? `${name}.exe` : name) : name);
const TABLES = ["account", "invitation", "seat_reservation", "session_activity", "audit_event", "rate_limit"];

let db: TestDb;
let restoreName: string;
let work: string;

beforeAll(async () => {
  db = await createTestDb();
  work = mkdtempSync(join(tmpdir(), "agi-backup-"));
});
afterAll(async () => {
  rmSync(work, { recursive: true, force: true });
  const admin = postgres(db.adminUrl, { max: 1, onnotice: () => {} });
  if (restoreName) await admin.unsafe(`drop database if exists ${restoreName} with (force)`);
  await admin.end();
  await db.drop();
});

function run(name: string, args: string[]) {
  const r = spawnSync(bin(name), args, { encoding: "utf8" });
  if (r.error) throw new Error(`${name} not available: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${name} exited ${r.status}: ${r.stderr}`);
  return r.stdout;
}

async function fingerprint(url: string) {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const out: Record<string, string> = {};
    for (const t of TABLES) {
      const [row] = await sql.unsafe(`select count(*)::int n, md5(coalesce(string_agg(t::text, '|' order by t::text), '')) h from agi.${t} t`);
      out[t] = `${row!.n}:${row!.h}`;
    }
    const [m] = await sql.unsafe("select count(*)::int n from drizzle.__drizzle_migrations");
    out.migrations = String(m!.n);
    const rls = await sql.unsafe("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'agi' and c.relkind = 'r' and c.relrowsecurity order by 1");
    out.rls = rls.map((r) => r.relname).join(",");
    return out;
  } finally {
    await sql.end();
  }
}

describe("local backup and restoration drill", () => {
  it("restores data, migrations, grants, RLS and immutability triggers exactly", async () => {
    const serverMajor = Number((await db.owner`show server_version_num`)[0]!.server_version_num) / 10000;
    const clientMajor = Number(run("pg_dump", ["--version"]).match(/(\d+)\./)?.[1]);
    expect(clientMajor, "pg_dump must be at least the server major version").toBeGreaterThanOrEqual(Math.floor(serverMajor));

    // Synthetic state covering every table.
    const admin = new FakeProviderAdmin();
    const a = await createInvitation(db.runtime, { email: "drill-a@example.invalid", issuer: { kind: "operator" } });
    const ra = await redeemInvitation(db.runtime, admin, { token: a.token, password: SYNTHETIC_PASSWORD });
    const b = await createInvitation(db.runtime, { email: "drill-b@example.invalid", issuer: { kind: "operator" } });
    const rb = await redeemInvitation(db.runtime, admin, { token: b.token, password: SYNTHETIC_PASSWORD });
    if (!ra.ok || !rb.ok) throw new Error("seed failed");
    await createInvitation(db.runtime, { email: "drill-c@example.invalid", issuer: { kind: "operator" } });
    await db.runtime`insert into agi.session_activity (session_id, account_id, started_at, last_seen_at) values (gen_random_uuid(), ${ra.accountId}, now(), now())`;
    await revokeAccount(db.runtime, admin, { accountId: rb.accountId, actor: { kind: "operator" } });
    await consumeRateLimit(db.runtime, "drill", "client", { limit: 5, windowSeconds: 60 });
    const before = await fingerprint(db.ownerUrl);

    const file = join(work, "agi.dump");
    const started = Date.now();
    run("pg_dump", ["--format=custom", "--file", file, "--dbname", db.ownerUrl]);
    const dumpMs = Date.now() - started;

    restoreName = `agi_it_${randomBytes(6).toString("hex")}`;
    const adminSql = postgres(db.adminUrl, { max: 1, onnotice: () => {} });
    await adminSql.unsafe(`create database ${restoreName}`);
    await adminSql.end();
    const restoreUrl = new URL(db.ownerUrl);
    restoreUrl.pathname = `/${restoreName}`;
    const restoreStarted = Date.now();
    run("pg_restore", ["--exit-on-error", "--dbname", restoreUrl.toString(), file]);
    const restoreMs = Date.now() - restoreStarted;

    expect(await fingerprint(restoreUrl.toString())).toEqual(before);

    // Least-privilege grants and append-only triggers survive the restore.
    const runtimeRestore = new URL(db.runtimeUrl);
    runtimeRestore.pathname = `/${restoreName}`;
    const rt = postgres(runtimeRestore.toString(), { max: 1, onnotice: () => {} });
    const own = postgres(restoreUrl.toString(), { max: 1, onnotice: () => {} });
    try {
      await expect(rt`update agi.audit_event set action = 'x'`).rejects.toMatchObject({ code: "42501" });
      await expect(rt`insert into agi.seat_reservation (seat_no) values (2)`).rejects.toMatchObject({ code: "42501" });
      await expect(own`update agi.audit_event set action = 'x'`).rejects.toMatchObject({ code: "42501" });
      expect((await rt`select count(*)::int as n from agi.account where status = 'active'`)[0]!.n).toBe(1);
    } finally {
      await rt.end();
      await own.end();
    }
    console.log(`backup drill: dump ${statSync(file).size} bytes in ${dumpMs} ms, restore ${restoreMs} ms`);
  });
});
