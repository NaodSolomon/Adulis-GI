// Category: REAL PostgreSQL. AGI-L1-006 search, filters, watchlist, assessment and company profile (synthetic data).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, ValidationError } from "@/server/data/common";
import { addChild, assessOpportunity, getOpportunity, isWatched, listOpportunities, PAGE_SIZE, quickCapture, setArchived, setWatched } from "@/server/data/opportunities";
import { getProfile, saveProfile } from "@/server/data/profile";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let a: string;
let b: string;
const ids: Record<string, string> = {};
const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
const names = (r: { rows: { master_name: string }[] }) => r.rows.map((x) => x.master_name).sort();

async function founder(email: string) {
  const [r] = await db.owner<{ id: string }[]>`insert into agi.account (auth_subject, email) values (gen_random_uuid(), ${email}) returning id`;
  return r!.id;
}
async function cycle(name: string, assess: Partial<{ priority: string; eligibility: string; verification: string; eligibleStages: string[] }> = {}) {
  const { cycleId } = await quickCapture(db.runtime, a, { title: name, sourceUrl: "https://example.invalid/s" });
  const c = (await getOpportunity(db.runtime, cycleId))!.cycle;
  await assessOpportunity(db.runtime, a, { cycleId, version: c.version, priority: "none", eligibility: "unknown", verification: "unverified", ...assess });
  ids[name] = cycleId;
  return cycleId;
}

beforeAll(async () => {
  db = await createTestDb();
  a = await founder("search-a@example.invalid");
  b = await founder("search-b@example.invalid");
  const grant = await cycle("F Grant ET", { eligibility: "eligible", priority: "high", verification: "verified", eligibleStages: ["seed", "pre_seed"] });
  await addChild(db.runtime, a, "geography", { cycleId: grant, dimension: "applicant", countryCode: "ET" });
  await addChild(db.runtime, a, "benefit", { cycleId: grant, kind: "grant", amountKind: "up_to", amountMax: "50000", currency: "USD" });
  await addChild(db.runtime, a, "term", { cycleId: grant, mechanism: "none" });
  await addChild(db.runtime, a, "event", { cycleId: grant, kind: "deadline", title: "Deadline", date: day(10) });
  const vc = await cycle("F Accelerator KE", { eligibility: "conditionally_eligible", eligibleStages: ["seed"] });
  await addChild(db.runtime, a, "geography", { cycleId: vc, dimension: "applicant", countryCode: "KE" });
  await addChild(db.runtime, a, "geography", { cycleId: vc, dimension: "applicant", countryCode: "ET", include: "exclude" });
  await addChild(db.runtime, a, "benefit", { cycleId: vc, kind: "equity_investment", amountKind: "exact", amountMin: "100000", currency: "USD" });
  await addChild(db.runtime, a, "term", { cycleId: vc, mechanism: "equity", equityMinPct: "6", equityMaxPct: "7" });
  await addChild(db.runtime, a, "event", { cycleId: vc, kind: "deadline", title: "Deadline", date: day(60) });
  const big = await cycle("F Big Equity", { eligibility: "ineligible" });
  await addChild(db.runtime, a, "term", { cycleId: big, mechanism: "safe", equityMaxPct: "15" });
  await addChild(db.runtime, a, "benefit", { cycleId: big, kind: "equity_investment", amountKind: "exact", amountMin: "100000", currency: "EUR" });
  await cycle("F Future", { eligibility: "future_eligible" });
  await cycle("F Unknown"); // nothing recorded
});
afterAll(async () => {
  await db?.drop();
});

describe("opportunity filters", () => {
  it("keeps eligibility states distinct: only 'eligible' matches eligible", async () => {
    expect(names(await listOpportunities(db.runtime, { q: "F ", eligibility: "eligible" }))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", eligibility: "conditionally_eligible" }))).toEqual(["F Accelerator KE"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", eligibility: "future_eligible" }))).toEqual(["F Future"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", eligibility: "ineligible" }))).toEqual(["F Big Equity"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", eligibility: "unknown" }))).toEqual(["F Unknown"]);
  });

  it("filters by geography (included countries only), stage, funding type and amount with currency", async () => {
    expect(names(await listOpportunities(db.runtime, { q: "F ", country: "et" }))).toEqual(["F Grant ET"]); // KE excludes ET
    expect(names(await listOpportunities(db.runtime, { q: "F ", stage: "seed" }))).toEqual(["F Accelerator KE", "F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", stage: "pre_seed" }))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", fundingType: "equity_investment" }))).toEqual(["F Accelerator KE", "F Big Equity"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", minAmount: "60000", currency: "usd" }))).toEqual(["F Accelerator KE"]);
    await expect(listOpportunities(db.runtime, { minAmount: "1000" })).rejects.toBeInstanceOf(ValidationError); // no currency
    await expect(listOpportunities(db.runtime, { country: "ETH" })).rejects.toBeInstanceOf(ValidationError);
    await expect(listOpportunities(db.runtime, { stage: "unicorn" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("filters equity as takes / none / unknown and by a known maximum", async () => {
    expect(names(await listOpportunities(db.runtime, { q: "F ", equity: "takes_equity" }))).toEqual(["F Accelerator KE", "F Big Equity"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", equity: "no_equity" }))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", equity: "unknown" }))).toEqual(["F Future", "F Unknown"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", maxEquity: "10" }))).toEqual(["F Accelerator KE", "F Grant ET"]);
  });

  it("filters deadlines by dated windows; month-only or missing deadlines never match a window", async () => {
    expect(names(await listOpportunities(db.runtime, { q: "F ", deadline: "30" }))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", deadline: "90" }))).toEqual(["F Accelerator KE", "F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", deadline: "none" }))).toEqual(["F Big Equity", "F Future", "F Unknown"]);
  });

  it("filters by verification, priority, attendance and application status", async () => {
    expect(names(await listOpportunities(db.runtime, { q: "F ", verification: "verified" }))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", priority: "high" }))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", attendance: "unknown" })).length).toBe(5);
    await db.owner`insert into agi.application (cycle_id, status, created_by) values (${ids["F Future"]!}, 'preparing', ${a})`;
    expect(names(await listOpportunities(db.runtime, { q: "F ", application: "preparing" }))).toEqual(["F Future"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", application: "none" })).length).toBe(4);
  });

  it("keeps counts consistent with rows across pages and archive scopes", async () => {
    for (let i = 0; i < PAGE_SIZE + 3; i++) await quickCapture(db.runtime, a, { title: `Paged ${String(i).padStart(2, "0")}`, sourceUrl: "https://example.invalid/p" });
    const p1 = await listOpportunities(db.runtime, { q: "Paged" });
    const p2 = await listOpportunities(db.runtime, { q: "Paged", page: "2" });
    expect(p1.total).toBe(PAGE_SIZE + 3);
    expect(p2.total).toBe(PAGE_SIZE + 3);
    expect(p1.rows.length + p2.rows.length).toBe(PAGE_SIZE + 3);
    expect(new Set([...p1.rows, ...p2.rows].map((r) => r.cycle_id)).size).toBe(PAGE_SIZE + 3);
    const c = (await getOpportunity(db.runtime, ids["F Unknown"]!))!.cycle;
    await setArchived(db.runtime, a, { cycleId: c.id, cycleVersion: c.version, archived: true });
    expect(names(await listOpportunities(db.runtime, { q: "F Unknown" }))).toEqual([]);
    expect(names(await listOpportunities(db.runtime, { q: "F Unknown", archived: "1" }))).toEqual(["F Unknown"]);
    expect(names(await listOpportunities(db.runtime, { q: "F ", archived: "1", eligibility: "unknown" }))).toEqual(["F Unknown"]);
  });
});

describe("personal watchlist", () => {
  it("is private to each founder and respects the archive scope", async () => {
    await setWatched(db.runtime, a, { cycleId: ids["F Grant ET"]!, watched: "true" });
    await setWatched(db.runtime, a, { cycleId: ids["F Grant ET"]!, watched: "true" }); // idempotent
    await setWatched(db.runtime, b, { cycleId: ids["F Accelerator KE"]!, watched: "true" });
    expect(names(await listOpportunities(db.runtime, { watch: "1" }, a))).toEqual(["F Grant ET"]);
    expect(names(await listOpportunities(db.runtime, { watch: "1" }, b))).toEqual(["F Accelerator KE"]);
    expect(await isWatched(db.runtime, b, ids["F Grant ET"]!)).toBe(false);
    expect((await listOpportunities(db.runtime, { q: "F Grant" }, a)).rows[0]!.watched).toBe(true);
    expect((await listOpportunities(db.runtime, { q: "F Grant" }, b)).rows[0]!.watched).toBe(false);
    await expect(listOpportunities(db.runtime, { watch: "1" })).rejects.toBeInstanceOf(ValidationError);
    // Raw runtime access without an acting founder sees no watchlist rows; one founder can't add rows for another.
    expect(await db.runtime`select * from agi.watchlist_entry`).toHaveLength(0);
    await expect(db.runtime.begin(async (tx) => {
      await tx`select set_config('agi.account_id', ${b}, true)`;
      await tx`insert into agi.watchlist_entry (account_id, cycle_id) values (${a}, ${ids["F Future"]!})`;
    })).rejects.toMatchObject({ code: "42501" });
    await setWatched(db.runtime, a, { cycleId: ids["F Grant ET"]!, watched: "false" });
    expect((await listOpportunities(db.runtime, { watch: "1" }, a)).total).toBe(0);
  });
});

describe("manual assessment", () => {
  it("validates stages, deduplicates, and detects stale versions", async () => {
    const id = ids["F Future"]!;
    const c = (await getOpportunity(db.runtime, id))!.cycle;
    await expect(assessOpportunity(db.runtime, a, { cycleId: id, version: c.version, priority: "high", eligibility: "eligible", verification: "verified", eligibleStages: ["series_z"] })).rejects.toBeInstanceOf(ValidationError);
    await assessOpportunity(db.runtime, b, { cycleId: id, version: c.version, priority: "medium", eligibility: "future_eligible", verification: "partially_verified", eligibleStages: ["growth", "growth"], needsResearch: "on" });
    await expect(assessOpportunity(db.runtime, a, { cycleId: id, version: c.version, priority: "low", eligibility: "unknown", verification: "unverified" })).rejects.toBeInstanceOf(ConflictError);
    expect((await getOpportunity(db.runtime, id))!.cycle).toMatchObject({ priority: "medium", eligible_stages: ["growth"], needs_research: true });
  });
});

describe("company profile", () => {
  it("saves immutable versions and rejects saves based on an outdated version", async () => {
    expect((await getProfile(db.runtime)).active).toBeNull();
    await saveProfile(db.runtime, a, { basedOn: 0, legalName: "Synthetic Commerce PLC", registrationStatus: "registered", incorporationCountry: "et", fundingStage: "pre_seed", sectors: "social commerce, logistics, logistics" });
    await expect(saveProfile(db.runtime, b, { basedOn: 0, legalName: "Racing edit" })).rejects.toBeInstanceOf(ConflictError);
    await saveProfile(db.runtime, b, { basedOn: 1, legalName: "Synthetic Commerce PLC", fundingStage: "seed", sectors: "social commerce" });
    const p = await getProfile(db.runtime);
    expect(p.active).toMatchObject({ version: 2, funding_stage: "seed", sectors: ["social commerce"], author: "search-b@example.invalid" });
    expect(p.history.map((h) => h.version)).toEqual([2, 1]);
    expect(p.history[1]).toMatchObject({ incorporation_country: "ET", sectors: ["social commerce", "logistics"] });
    await expect(db.runtime`update agi.profile_version set legal_name = 'rewritten'`).rejects.toMatchObject({ code: "42501" });
    await expect(saveProfile(db.runtime, a, { basedOn: 2, incorporationCountry: "Ethiopia" })).rejects.toBeInstanceOf(ValidationError);
  });
});
