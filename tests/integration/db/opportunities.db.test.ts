// Category: REAL PostgreSQL. AGI-L1-002 opportunity data layer (synthetic data only).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, ValidationError } from "@/server/data/common";
import {
  addChild, addCycle, createOpportunity, getOpportunity, listOpportunities, quickCapture, removeChild, setArchived, updateOpportunity,
  zonedToInstant,
} from "@/server/data/opportunities";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let founder: string;
let other: string;

beforeAll(async () => {
  db = await createTestDb();
  const rows = await db.owner<{ id: string }[]>`
    insert into agi.account (auth_subject, email) values (gen_random_uuid(), 'opp-a@example.invalid'), (gen_random_uuid(), 'opp-b@example.invalid') returning id`;
  founder = rows[0]!.id;
  other = rows[1]!.id;
});
afterAll(async () => {
  await db?.drop();
});

const editInput = async (cycleId: string, overrides: Record<string, unknown> = {}) => {
  const d = (await getOpportunity(db.runtime, cycleId))!;
  return {
    cycleId, cycleVersion: d.cycle.version, masterVersion: d.cycle.master_version, name: d.cycle.master_name, cycleLabel: d.cycle.cycle_label,
    status: d.cycle.status, verification: d.cycle.verification, priority: d.cycle.priority, eligibility: d.cycle.eligibility,
    attendance: d.cycle.attendance, relocation: d.cycle.relocation, recurrence: d.cycle.recurrence, categories: d.categories.map((c) => c.code),
    needsResearch: "on", ...overrides,
  };
};

describe("quick capture", () => {
  it("needs only a title and a source; category and deadline are optional; the record is marked incomplete", async () => {
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Accelerator", sourceUrl: "https://example.invalid/call" });
    const d = (await getOpportunity(db.runtime, cycleId))!;
    expect(d.cycle).toMatchObject({ master_name: "Synthetic Accelerator", cycle_label: "Current cycle", needs_research: true, status: "unknown", verification: "unverified" });
    expect(d.categories).toHaveLength(0);
    expect(d.events).toHaveLength(0);
    expect(d.evidence).toHaveLength(1);
    expect(d.benefits).toHaveLength(0); // no invented funding amounts
  });

  it("accepts pasted text instead of a link, plus optional category and date-only deadline", async () => {
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Grant", sourceText: "Call text pasted from a newsletter.", categoryCode: "CAT-03", deadline: "2027-04-30" });
    const d = (await getOpportunity(db.runtime, cycleId))!;
    expect(d.categories.map((c) => c.code)).toEqual(["CAT-03"]);
    expect(d.events[0]).toMatchObject({ kind: "deadline", date_precision: "date", starts_at: null }); // no invented closing time
  });

  it("rejects a capture without any source, and non-web links", async () => {
    await expect(quickCapture(db.runtime, founder, { title: "No source" })).rejects.toBeInstanceOf(ValidationError);
    await expect(quickCapture(db.runtime, founder, { title: "Bad link", sourceUrl: "javascript:alert(1)" })).rejects.toBeInstanceOf(ValidationError);
    await expect(quickCapture(db.runtime, founder, { title: "  ", sourceUrl: "https://example.invalid" })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("full records, categories and cycles", () => {
  it("one record can belong to many categories without duplicating the canonical opportunity", async () => {
    const { cycleId } = await createOpportunity(db.runtime, founder, { name: "Synthetic Government Accelerator", cycleLabel: "2027", categories: ["CAT-01", "CAT-03", "CAT-09", "CAT-03"], primaryCategory: "CAT-01", organizerName: "Synthetic Ministry" });
    const d = (await getOpportunity(db.runtime, cycleId))!;
    expect(d.categories.map((c) => c.code)).toEqual(["CAT-01", "CAT-03", "CAT-09"]);
    for (const cat of ["CAT-01", "CAT-03", "CAT-09"]) {
      const list = await listOpportunities(db.runtime, { category: cat, q: "Government Accelerator" });
      expect(list.rows.filter((r) => r.cycle_id === cycleId)).toHaveLength(1);
    }
    const all = await listOpportunities(db.runtime, { q: "Synthetic Government Accelerator" });
    expect(all.total).toBe(1);
  });

  it("a new application period is a new cycle; the earlier cycle keeps its data", async () => {
    const { cycleId } = await createOpportunity(db.runtime, founder, { name: "Synthetic Annual Fellowship", cycleLabel: "2026", status: "closed" });
    const d = (await getOpportunity(db.runtime, cycleId))!;
    const { cycleId: next } = await addCycle(db.runtime, founder, { masterId: d.cycle.master_id, cycleLabel: "2027", status: "upcoming" });
    expect((await getOpportunity(db.runtime, cycleId))!.cycle.status).toBe("closed");
    expect((await getOpportunity(db.runtime, next))!.siblings.map((s) => s.cycle_label)).toEqual(["2026"]);
    await expect(addCycle(db.runtime, founder, { masterId: d.cycle.master_id, cycleLabel: "2026" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("detects concurrent edits instead of losing one founder's changes", async () => {
    const { cycleId } = await createOpportunity(db.runtime, founder, { name: "Synthetic Competition", cycleLabel: "2027" });
    const stale = await editInput(cycleId);
    await updateOpportunity(db.runtime, founder, { ...stale, summary: "First edit" });
    await expect(updateOpportunity(db.runtime, other, { ...stale, summary: "Second edit from an old copy" })).rejects.toBeInstanceOf(ConflictError);
    expect((await getOpportunity(db.runtime, cycleId))!.cycle.summary).toBe("First edit");
    // A fresh copy applies cleanly.
    await updateOpportunity(db.runtime, other, { ...(await editInput(cycleId)), summary: "Second edit", needsResearch: "" });
    const d = (await getOpportunity(db.runtime, cycleId))!;
    expect(d.cycle).toMatchObject({ summary: "Second edit", needs_research: false, updated_by: other });
  });

  it("archives and restores without deleting, and filters by archive state", async () => {
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Archive Case", sourceUrl: "https://example.invalid/a" });
    const v1 = (await getOpportunity(db.runtime, cycleId))!.cycle.version;
    await setArchived(db.runtime, founder, { cycleId, cycleVersion: v1, archived: true });
    expect((await listOpportunities(db.runtime, { q: "Archive Case" })).total).toBe(0);
    expect((await listOpportunities(db.runtime, { q: "Archive Case", archived: "1" })).total).toBe(1);
    await expect(setArchived(db.runtime, founder, { cycleId, cycleVersion: v1, archived: false })).rejects.toBeInstanceOf(ConflictError); // stale version
    const v2 = (await getOpportunity(db.runtime, cycleId))!.cycle.version;
    await setArchived(db.runtime, founder, { cycleId, cycleVersion: v2, archived: false });
    expect((await listOpportunities(db.runtime, { q: "Archive Case" })).total).toBe(1);
  });
});

describe("child records", () => {
  it("stores funding with original currency, keeps unknown amounts unknown, and validates ranges", async () => {
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Funding Detail", sourceUrl: "https://example.invalid/f" });
    await addChild(db.runtime, founder, "benefit", { cycleId, kind: "grant", amountKind: "up_to", amountMax: "20000", currency: "eur" });
    await addChild(db.runtime, founder, "benefit", { cycleId, kind: "technology_credits" });
    await expect(addChild(db.runtime, founder, "benefit", { cycleId, kind: "grant", amountKind: "exact", amountMin: "500" })).rejects.toBeInstanceOf(ValidationError); // no currency
    await expect(addChild(db.runtime, founder, "benefit", { cycleId, kind: "grant", amountKind: "range", amountMin: "9", amountMax: "1", currency: "USD" })).rejects.toBeInstanceOf(ValidationError);
    await addChild(db.runtime, founder, "term", { cycleId, mechanism: "equity", equityMinPct: "6", equityMaxPct: "7.5" });
    await expect(addChild(db.runtime, founder, "term", { cycleId, equityMaxPct: "101" })).rejects.toBeInstanceOf(ValidationError);
    const d = (await getOpportunity(db.runtime, cycleId))!;
    expect(d.benefits.find((b) => b.kind === "grant")).toMatchObject({ currency: "EUR", amount_max: "20000.00", amount_min: null });
    expect(d.benefits.find((b) => b.kind === "technology_credits")).toMatchObject({ amount_kind: "unknown", amount_min: null, amount_max: null });
    expect(d.terms[0]).toMatchObject({ equity_min_pct: "6.0000", equity_max_pct: "7.5000" });
    await removeChild(db.runtime, founder, "benefit", { cycleId, id: d.benefits[0]!.id });
    expect((await getOpportunity(db.runtime, cycleId))!.benefits).toHaveLength(1);
  });

  it("keeps eligibility 'mandatory' unknown unless stated, and geography as country or region", async () => {
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Eligibility", sourceUrl: "https://example.invalid/e" });
    await addChild(db.runtime, founder, "eligibility", { cycleId, dimension: "stage", description: "Pre-seed or seed", mandatory: "" });
    await addChild(db.runtime, founder, "eligibility", { cycleId, dimension: "legal", description: "Registered company", mandatory: "yes" });
    await addChild(db.runtime, founder, "geography", { cycleId, dimension: "applicant", countryCode: "et" });
    await expect(addChild(db.runtime, founder, "geography", { cycleId, dimension: "applicant", countryCode: "ET", region: "Africa" })).rejects.toBeInstanceOf(ValidationError);
    const d = (await getOpportunity(db.runtime, cycleId))!;
    expect(d.eligibility.map((e) => e.mandatory)).toEqual(expect.arrayContaining([null, true]));
    expect(d.geography[0]).toMatchObject({ country_code: "ET", include: true });
  });

  it("records date-only deadlines without a time, and exact times only with the organiser's timezone", async () => {
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Dates", sourceUrl: "https://example.invalid/d" });
    await addChild(db.runtime, founder, "event", { cycleId, kind: "deadline", title: "Closes", date: "2027-03-31" });
    await addChild(db.runtime, founder, "event", { cycleId, kind: "deadline", title: "Exact close", date: "2027-03-31", time: "17:00", timezone: "Europe/London" });
    await expect(addChild(db.runtime, founder, "event", { cycleId, kind: "deadline", title: "x", date: "2027-03-31", time: "17:00" })).rejects.toBeInstanceOf(ValidationError);
    await expect(addChild(db.runtime, founder, "event", { cycleId, kind: "deadline", title: "x", date: "2027-03-31", time: "17:00", timezone: "Mars/Olympus" })).rejects.toBeInstanceOf(ValidationError);
    const d = (await getOpportunity(db.runtime, cycleId))!;
    const exact = d.events.find((e) => e.date_precision === "exact")!;
    expect((exact.starts_at as Date).toISOString()).toBe("2027-03-31T16:00:00.000Z"); // BST, UTC+1
    expect(d.events.find((e) => e.date_precision === "date")).toMatchObject({ starts_at: null });
  });

  it("converts wall-clock times across DST correctly", () => {
    expect(zonedToInstant("2027-01-15", "09:00", "America/New_York").toISOString()).toBe("2027-01-15T14:00:00.000Z");
    expect(zonedToInstant("2027-07-15", "09:00", "America/New_York").toISOString()).toBe("2027-07-15T13:00:00.000Z");
    expect(zonedToInstant("2027-03-31", "23:59", "Africa/Addis_Ababa").toISOString()).toBe("2027-03-31T20:59:00.000Z");
  });
});

describe("listing and search", () => {
  it("paginates with stable totals and escapes LIKE wildcards in search", async () => {
    for (let i = 0; i < 27; i++) await quickCapture(db.runtime, founder, { title: `Synthetic Page Item ${i}`, sourceUrl: `https://example.invalid/p${i}` });
    const p1 = await listOpportunities(db.runtime, { q: "Synthetic Page Item" });
    const p2 = await listOpportunities(db.runtime, { q: "Synthetic Page Item", page: "2" });
    expect(p1.total).toBe(27);
    expect(p1.rows).toHaveLength(25);
    expect(p2.rows).toHaveLength(2);
    expect(new Set([...p1.rows, ...p2.rows].map((r) => r.cycle_id)).size).toBe(27);
    expect((await listOpportunities(db.runtime, { q: "%" })).total).toBe(0);
  });

  it("writes business audit events for captures", async () => {
    const rows = await db.runtime`select 1 from agi.audit_event where action = 'opportunity.captured' and actor_id = ${founder}`;
    expect(rows.length).toBeGreaterThan(0);
  });
});
