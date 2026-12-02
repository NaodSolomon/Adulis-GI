// Category: REAL PostgreSQL. AGI-L1-001 core intelligence schema: migrations, invariants, history, isolation.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres, { type Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let a: string; // founder A
let b: string; // founder B
const code = (q: Promise<unknown>) => q.then(() => "ok", (e: { code?: string }) => e.code);

/** Runs `fn` as the runtime role with the acting founder set for RLS (transaction-scoped). */
async function as<T>(account: string | null, fn: (tx: Sql) => Promise<T>): Promise<T> {
  return db.runtime.begin(async (tx) => {
    if (account) await tx`select set_config('agi.account_id', ${account}, true)`;
    return fn(tx as unknown as Sql);
  }) as Promise<T>;
}

beforeAll(async () => {
  db = await createTestDb();
  const rows = await db.owner<{ id: string }[]>`
    insert into agi.account (auth_subject, email) values (gen_random_uuid(), 'l1-a@example.invalid'), (gen_random_uuid(), 'l1-b@example.invalid')
    returning id`;
  a = rows[0]!.id;
  b = rows[1]!.id;
});
afterAll(async () => {
  await db?.drop();
});

async function newCycle(label = "2027 cohort") {
  const [m] = await db.runtime<{ id: string }[]>`insert into agi.opportunity_master (name, created_by) values ('Synthetic Program', ${a}) returning id`;
  const [c] = await db.runtime<{ id: string }[]>`insert into agi.program_cycle (master_id, cycle_label, created_by) values (${m!.id}, ${label}, ${a}) returning id`;
  return { masterId: m!.id, cycleId: c!.id };
}

describe("migrations", () => {
  it("fresh install applies all three migrations and seeds exactly 20 categories", async () => {
    expect(db.migrationsApplied).toBe(3);
    const [cats] = await db.runtime<{ n: number }[]>`select count(*)::int n from agi.category`;
    expect(cats!.n).toBe(20);
  });

  it("upgrades an existing authentication-only database without touching its data", async () => {
    // Build a migrations folder containing only 0000 and 0001 (the integrated AGI-L0-003 schema).
    const dir = mkdtempSync(join(tmpdir(), "agi-mig-"));
    cpSync("drizzle", dir, { recursive: true });
    const journal = JSON.parse(readFileSync(join(dir, "meta", "_journal.json"), "utf8"));
    journal.entries = journal.entries.filter((e: { idx: number }) => e.idx <= 1);
    writeFileSync(join(dir, "meta", "_journal.json"), JSON.stringify(journal));
    const admin = postgres(db.adminUrl, { max: 1, onnotice: () => {} });
    const name = `${db.name}_up`;
    await admin.unsafe(`create database ${name}`);
    const url = new URL(db.ownerUrl);
    url.pathname = `/${name}`;
    const owner = postgres(url.toString(), { max: 1, onnotice: () => {} });
    try {
      await migrate(drizzle(owner), { migrationsFolder: dir });
      await owner`insert into agi.account (auth_subject, email) values (gen_random_uuid(), 'legacy@example.invalid')`;
      await owner`insert into agi.audit_event (actor_type, action, outcome) values ('system', 'legacy.event', 'success')`;
      const before = await owner<{ n: number }[]>`select (select count(*) from agi.account)::int + (select count(*) from agi.audit_event)::int as n`;
      await migrate(drizzle(owner), { migrationsFolder: "drizzle" });
      const after = await owner<{ n: number }[]>`select (select count(*) from agi.account)::int + (select count(*) from agi.audit_event)::int as n`;
      expect(after[0]!.n).toBe(before[0]!.n);
      expect((await owner<{ n: number }[]>`select count(*)::int n from agi.category`)[0]!.n).toBe(20);
      expect((await owner<{ n: number }[]>`select count(*)::int n from drizzle.__drizzle_migrations`)[0]!.n).toBe(3);
    } finally {
      await owner.end();
      await admin.unsafe(`drop database if exists ${name} with (force)`);
      await admin.end();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("invariants", () => {
  it("keeps historical cycles distinct: a new period is a new cycle, the same label cannot be reused", async () => {
    const { masterId } = await newCycle("2026 cohort");
    await db.runtime`insert into agi.program_cycle (master_id, cycle_label) values (${masterId}, '2027 cohort')`;
    expect(await code(db.runtime`insert into agi.program_cycle (master_id, cycle_label) values (${masterId}, '2026 cohort')`)).toBe("23505");
  });

  it("supports multi-category membership with at most one primary category", async () => {
    const { cycleId } = await newCycle();
    await db.runtime`insert into agi.cycle_category (cycle_id, category_code, is_primary) values (${cycleId}, 'CAT-01', true), (${cycleId}, 'CAT-03', false), (${cycleId}, 'CAT-15', false)`;
    expect(await code(db.runtime`insert into agi.cycle_category (cycle_id, category_code, is_primary) values (${cycleId}, 'CAT-09', true)`)).toBe("23505");
    expect(await code(db.runtime`insert into agi.cycle_category (cycle_id, category_code) values (${cycleId}, 'CAT-99')`)).toBe("23503");
  });

  it("keeps unknown amounts NULL and requires currency, valid ranges and percentages", async () => {
    const { cycleId } = await newCycle();
    await db.runtime`insert into agi.benefit (cycle_id, kind) values (${cycleId}, 'grant')`; // amount unknown: fine
    expect(await code(db.runtime`insert into agi.benefit (cycle_id, kind, amount_kind, amount_min) values (${cycleId}, 'grant', 'exact', 1000)`)).toBe("23514"); // no currency
    expect(await code(db.runtime`insert into agi.benefit (cycle_id, kind, amount_kind, amount_min, amount_max, currency) values (${cycleId}, 'grant', 'range', 5000, 1000, 'USD')`)).toBe("23514");
    expect(await code(db.runtime`insert into agi.benefit (cycle_id, kind, amount_kind, amount_min, currency) values (${cycleId}, 'grant', 'unknown', 5, 'USD')`)).toBe("23514");
    await db.runtime`insert into agi.financial_term (cycle_id, mechanism, equity_min_pct, equity_max_pct) values (${cycleId}, 'equity', 6.0000, 7.5000)`;
    expect(await code(db.runtime`insert into agi.financial_term (cycle_id, equity_max_pct) values (${cycleId}, 100.0001)`)).toBe("23514");
    const [row] = await db.runtime<{ amount_min: string | null }[]>`select amount_min from agi.benefit where cycle_id = ${cycleId} and amount_kind = 'unknown'`;
    expect(row!.amount_min).toBeNull();
  });

  it("preserves calendar date precision: no invented time for date-only deadlines", async () => {
    const { cycleId } = await newCycle();
    await db.runtime`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_date) values (${cycleId}, 'deadline', 'Applications close', 'date', '2027-03-31')`;
    await db.runtime`insert into agi.calendar_event (cycle_id, kind, title, date_precision, starts_at, source_timezone) values (${cycleId}, 'deadline', 'Exact close', 'exact', '2027-03-31T23:59:00-05:00', 'America/New_York')`;
    await db.runtime`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_year, event_month) values (${cycleId}, 'opening', 'Opens', 'month', 2027, 1)`;
    expect(await code(db.runtime`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_date, starts_at) values (${cycleId}, 'deadline', 'x', 'date', '2027-03-31', now())`)).toBe("23514");
    expect(await code(db.runtime`insert into agi.calendar_event (cycle_id, kind, title, date_precision, starts_at) values (${cycleId}, 'deadline', 'x', 'exact', now())`)).toBe("23514"); // exact needs original zone
    expect(await code(db.runtime`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_date, is_official) values (${cycleId}, 'internal_deadline', 'x', 'date', '2027-03-01', true)`)).toBe("23514");
  });

  it("requires exactly one target for evidence and notes (no polymorphic ids)", async () => {
    const { cycleId, masterId } = await newCycle();
    const [s] = await db.runtime<{ id: string }[]>`insert into agi.knowledge_source (kind, title, url) values ('url', 'Synthetic source', 'https://example.invalid/s') returning id`;
    await db.runtime`insert into agi.evidence (source_id, cycle_id) values (${s!.id}, ${cycleId})`;
    expect(await code(db.runtime`insert into agi.evidence (source_id) values (${s!.id})`)).toBe("23514");
    expect(await code(db.runtime`insert into agi.evidence (source_id, cycle_id, master_id) values (${s!.id}, ${cycleId}, ${masterId})`)).toBe("23514");
    expect(await code(db.runtime`insert into agi.knowledge_source (kind, title) values ('url', 'URL source without URL')`)).toBe("23514");
  });

  it("records each funding event once, with investors as participants", async () => {
    const [st] = await db.runtime<{ id: string }[]>`insert into agi.startup (name) values ('Synthetic Startup') returning id`;
    const [inv1] = await db.runtime<{ id: string }[]>`insert into agi.investor (name) values ('Synthetic Fund 1') returning id`;
    const [inv2] = await db.runtime<{ id: string }[]>`insert into agi.investor (name) values ('Synthetic Fund 2') returning id`;
    const [tx] = await db.runtime<{ id: string }[]>`insert into agi.funding_transaction (startup_id, kind, amount, currency, amount_basis, announced_on, date_precision) values (${st!.id}, 'equity', 500000, 'USD', 'standalone', '2026-05-01', 'date') returning id`;
    await db.runtime`insert into agi.transaction_participant (transaction_id, investor_id, role) values (${tx!.id}, ${inv1!.id}, 'lead'), (${tx!.id}, ${inv2!.id}, 'participant')`;
    expect(await code(db.runtime`insert into agi.transaction_participant (transaction_id, investor_id) values (${tx!.id}, ${inv1!.id})`)).toBe("23505");
    const [sum] = await db.runtime<{ total: string }[]>`select sum(amount)::text total from agi.funding_transaction where startup_id = ${st!.id}`;
    expect(sum!.total).toBe("500000.00");
    expect(await code(db.runtime`insert into agi.funding_transaction (startup_id, amount) values (${st!.id}, 1)`)).toBe("23514"); // amount needs currency
  });

  it("allows one canonical application per cycle", async () => {
    const { cycleId } = await newCycle();
    await db.runtime`insert into agi.application (cycle_id, created_by) values (${cycleId}, ${a})`;
    expect(await code(db.runtime`insert into agi.application (cycle_id) values (${cycleId})`)).toBe("23505");
  });
});

describe("history, concurrency and permissions", () => {
  it("increments version on update and rejects stale writes (no lost updates)", async () => {
    const { cycleId } = await newCycle();
    const ok = await db.runtime`update agi.program_cycle set priority = 'high', updated_by = ${a} where id = ${cycleId} and version = 1`;
    expect(ok.count).toBe(1);
    const stale = await db.runtime`update agi.program_cycle set priority = 'low', updated_by = ${b} where id = ${cycleId} and version = 1`;
    expect(stale.count).toBe(0);
    const [row] = await db.runtime<{ version: number; priority: string }[]>`select version, priority from agi.program_cycle where id = ${cycleId}`;
    expect(row).toEqual({ version: 2, priority: "high" });
  });

  it("lets exactly one of two concurrent edits with the same expected version win", async () => {
    const { cycleId } = await newCycle();
    const [c1, c2] = [db.newRuntimeClient(), db.newRuntimeClient()];
    const results = await Promise.all([
      c1`update agi.program_cycle set summary = 'edit one' where id = ${cycleId} and version = 1`,
      c2`update agi.program_cycle set summary = 'edit two' where id = ${cycleId} and version = 1`,
    ]);
    expect(results.map((r) => r.count).sort()).toEqual([0, 1]);
  });

  it("captures immutable revisions that the runtime role can read but not forge or alter", async () => {
    const { cycleId } = await newCycle();
    await db.runtime`update agi.program_cycle set summary = 'revised', updated_by = ${b} where id = ${cycleId}`;
    const revs = await db.runtime<{ version: number; changed_by: string; summary: string | null }[]>`
      select version, changed_by, snapshot->>'summary' as summary from agi.record_revision where entity_type = 'program_cycle' and entity_id = ${cycleId} order by version`;
    expect(revs.map((r) => r.version)).toEqual([1, 2]);
    expect(revs[1]).toMatchObject({ changed_by: b, summary: "revised" });
    expect(await code(db.runtime`insert into agi.record_revision (entity_type, entity_id, version, snapshot) values ('x', gen_random_uuid(), 1, '{}')`)).toBe("42501");
    expect(await code(db.runtime`update agi.record_revision set snapshot = '{}'`)).toBe("42501");
    expect(await code(db.owner`delete from agi.record_revision`)).toBe("42501"); // trigger blocks even the owner
    expect(await code(db.runtime`update agi.program_cycle set created_by = ${b} where id = ${cycleId}`)).toBe("42501"); // identity immutable
  });

  it("forbids deleting records (archive instead) and keeps source revisions immutable", async () => {
    const [o] = await db.runtime<{ id: string }[]>`insert into agi.organization (name) values ('Synthetic Org') returning id`;
    expect(await code(db.runtime`delete from agi.organization where id = ${o!.id}`)).toBe("42501");
    await db.runtime`update agi.organization set archived_at = now(), archived_by = ${a} where id = ${o!.id}`;
    expect(await code(db.runtime`update agi.organization set archived_at = now(), archived_by = null where id = ${o!.id}`)).toBe("23514");
    const [s] = await db.runtime<{ id: string }[]>`insert into agi.knowledge_source (kind, title) values ('text', 'Synthetic note source') returning id`;
    await db.runtime`insert into agi.source_revision (source_id, revision, content_text) values (${s!.id}, 1, 'original text')`;
    expect(await code(db.runtime`update agi.source_revision set content_text = 'rewritten' where source_id = ${s!.id}`)).toBe("42501");
  });
});

describe("personal data isolation (row-level security)", () => {
  it("private notes are visible and editable only by their author; shared notes by every founder", async () => {
    const { cycleId } = await newCycle();
    await as(a, (tx) => tx`insert into agi.note (author_id, created_by, visibility, body, cycle_id) values (${a}, ${a}, 'private', 'A private thought', ${cycleId})`);
    await as(a, (tx) => tx`insert into agi.note (author_id, created_by, visibility, body, cycle_id) values (${a}, ${a}, 'shared', 'A shared note', ${cycleId})`);
    const seenByA = await as(a, (tx) => tx<{ body: string }[]>`select body from agi.note where cycle_id = ${cycleId} order by body`);
    const seenByB = await as(b, (tx) => tx<{ body: string }[]>`select body from agi.note where cycle_id = ${cycleId} order by body`);
    const seenByNobody = await as(null, (tx) => tx<{ body: string }[]>`select body from agi.note where cycle_id = ${cycleId}`);
    expect(seenByA.map((n) => n.body)).toEqual(["A private thought", "A shared note"]);
    expect(seenByB.map((n) => n.body)).toEqual(["A shared note"]);
    expect(seenByNobody.map((n) => n.body)).toEqual(["A shared note"]);
    const edit = await as(b, (tx) => tx`update agi.note set body = 'hijacked' where cycle_id = ${cycleId}`);
    expect(edit.count).toBe(0);
    expect(await code(as(b, (tx) => tx`insert into agi.note (author_id, visibility, body, cycle_id) values (${a}, 'private', 'forged', ${cycleId})`))).toBe("42501");
    // Private note text never reaches the shared revision history.
    const leaked = await db.runtime`select 1 from agi.record_revision where snapshot::text like '%A private thought%'`;
    expect(leaked).toHaveLength(0);
  });

  it("watchlists are personal", async () => {
    const { cycleId } = await newCycle();
    await as(a, (tx) => tx`insert into agi.watchlist_entry (account_id, cycle_id) values (${a}, ${cycleId})`);
    expect(await as(b, (tx) => tx`select 1 from agi.watchlist_entry where cycle_id = ${cycleId}`)).toHaveLength(0);
    expect(await code(as(b, (tx) => tx`insert into agi.watchlist_entry (account_id, cycle_id) values (${a}, ${cycleId})`))).toBe("42501");
  });
});
