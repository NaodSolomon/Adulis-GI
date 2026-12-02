// Category: REAL PostgreSQL. AGI-L1-004 startup intelligence and funding reports (synthetic data only).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import { createInvestor, setRecordArchived } from "@/server/data/directories";
import {
  addStartupDetail, addStatistic, getReport, getStartup, listReports, listStartups, newReportRevision, removeStartupDetail, saveReport, saveStartup,
} from "@/server/data/market";
import { quickCapture } from "@/server/data/opportunities";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let founder: string;

beforeAll(async () => {
  db = await createTestDb();
  [{ id: founder }] = (await db.owner<{ id: string }[]>`insert into agi.account (auth_subject, email) values (gen_random_uuid(), 'market@example.invalid') returning id`) as unknown as [{ id: string }];
});
afterAll(async () => {
  await db?.drop();
});

const iso = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v);

describe("startups", () => {
  it("creates with unknowns kept unknown, edits with conflict detection, archives and filters", async () => {
    const { id } = await saveStartup(db.runtime, founder, { name: "Synthetic Marketplace Co", countryCode: "et" });
    const s = (await getStartup(db.runtime, id))!.startup;
    expect(s).toMatchObject({ operating_status: "unknown", funding_stage: "unknown", founded_year: null, country_code: "ET", website: null });
    await saveStartup(db.runtime, founder, { id, version: s.version, name: "Synthetic Marketplace Co", operatingStatus: "active", foundedYear: "2021" });
    await expect(saveStartup(db.runtime, founder, { id, version: s.version, name: "Stale" })).rejects.toBeInstanceOf(ConflictError);
    expect((await listStartups(db.runtime, { q: "Synthetic Marketplace", type: "active" })).total).toBe(1);
    expect((await listStartups(db.runtime, { q: "Synthetic Marketplace", type: "inactive" })).total).toBe(0);
    const v = (await getStartup(db.runtime, id))!.startup.version;
    await setRecordArchived(db.runtime, founder, "startup", { id, version: v, archived: true });
    expect((await listStartups(db.runtime, { q: "Synthetic Marketplace" })).total).toBe(0);
    expect((await listStartups(db.runtime, { q: "Synthetic Marketplace", archived: "1" })).total).toBe(1);
  });

  it("validates names, years, websites and statuses", async () => {
    await expect(saveStartup(db.runtime, founder, { name: " " })).rejects.toBeInstanceOf(ValidationError);
    await expect(saveStartup(db.runtime, founder, { name: "Bad year", foundedYear: "21" })).rejects.toBeInstanceOf(ValidationError);
    await expect(saveStartup(db.runtime, founder, { name: "Bad site", website: "javascript:alert(1)" })).rejects.toBeInstanceOf(ValidationError);
    await expect(saveStartup(db.runtime, founder, { name: "Bad status", operatingStatus: "thriving" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("stores partial dates by precision and never fabricates a date", async () => {
    const { id } = await saveStartup(db.runtime, founder, { name: "Synthetic Dates Co" });
    await addStartupDetail(db.runtime, founder, "event", { startupId: id, kind: "founded", date: "2019-07-23", precision: "year" });
    await addStartupDetail(db.runtime, founder, "event", { startupId: id, kind: "launch", date: "2020-03-15", precision: "month" });
    await addStartupDetail(db.runtime, founder, "event", { startupId: id, kind: "expansion", date: "2022-11-02", precision: "unknown" });
    await expect(addStartupDetail(db.runtime, founder, "event", { startupId: id, kind: "award", precision: "date" })).rejects.toBeInstanceOf(ValidationError);
    const events = (await getStartup(db.runtime, id))!.events.map((e) => [e.kind, iso(e.event_date), e.date_precision]);
    expect(events).toEqual([["founded", "2019-01-01", "year"], ["launch", "2020-03-01", "month"], ["expansion", null, "unknown"]]);
    const evId = String((await getStartup(db.runtime, id))!.events[0]!.id);
    await removeStartupDetail(db.runtime, founder, "event", { startupId: id, id: evId });
    await expect(removeStartupDetail(db.runtime, founder, "event", { startupId: id, id: evId })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("records one funding event with several investors and counts it once", async () => {
    const { id } = await saveStartup(db.runtime, founder, { name: "Synthetic Seed Co" });
    const { id: a } = await createInvestor(db.runtime, founder, { name: "Synthetic Lead Fund" });
    const { id: b } = await createInvestor(db.runtime, founder, { name: "Synthetic Angel Two" });
    await addStartupDetail(db.runtime, founder, "transaction", { startupId: id, kind: "equity", stage: "seed", status: "closed", amount: "1000000", currency: "usd", amountBasis: "standalone", date: "2024-05-10", precision: "date" });
    const tx = (await getStartup(db.runtime, id))!.transactions[0]!;
    await addStartupDetail(db.runtime, founder, "participant", { transactionId: tx.id, investorId: a, role: "lead" });
    await addStartupDetail(db.runtime, founder, "participant", { transactionId: tx.id, investorId: b, role: "participant" });
    await expect(addStartupDetail(db.runtime, founder, "participant", { transactionId: tx.id, investorId: a, role: "participant" })).rejects.toBeInstanceOf(ValidationError);
    // A cumulative figure and a cancelled round must not be added to the disclosed total; an undisclosed amount stays undisclosed.
    await addStartupDetail(db.runtime, founder, "transaction", { startupId: id, kind: "equity", amount: "3000000", currency: "USD", amountBasis: "cumulative" });
    await addStartupDetail(db.runtime, founder, "transaction", { startupId: id, kind: "equity", status: "cancelled", amount: "500000", currency: "USD", amountBasis: "standalone" });
    await addStartupDetail(db.runtime, founder, "transaction", { startupId: id, kind: "grant" });
    const d = (await getStartup(db.runtime, id))!;
    expect(d.transactions).toHaveLength(4);
    expect(d.participants).toHaveLength(2);
    expect(d.totals).toEqual([{ currency: "USD", total: "1000000.00", events: 1 }]);
    expect(d.transactions.find((t) => t.kind === "grant")).toMatchObject({ amount: null, currency: null, amount_basis: "unknown", status: "unknown" });
    await removeStartupDetail(db.runtime, founder, "participant", { startupId: id, transactionId: tx.id, investorId: b });
    expect((await getStartup(db.runtime, id))!.participants).toHaveLength(1);
  });

  it("requires a currency with an amount and rejects participants of another startup's event on removal", async () => {
    const { id } = await saveStartup(db.runtime, founder, { name: "Synthetic Currency Co" });
    await expect(addStartupDetail(db.runtime, founder, "transaction", { startupId: id, amount: "100" })).rejects.toBeInstanceOf(ValidationError);
    const { id: other } = await saveStartup(db.runtime, founder, { name: "Synthetic Other Co" });
    const { id: inv } = await createInvestor(db.runtime, founder, { name: "Synthetic Cross Fund" });
    await addStartupDetail(db.runtime, founder, "transaction", { startupId: other });
    const t = (await getStartup(db.runtime, other))!.transactions[0]!;
    await addStartupDetail(db.runtime, founder, "participant", { transactionId: t.id, investorId: inv });
    await expect(removeStartupDetail(db.runtime, founder, "participant", { startupId: id, transactionId: t.id, investorId: inv })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("records programme participation once per cycle and outcome", async () => {
    const { id } = await saveStartup(db.runtime, founder, { name: "Synthetic Alumni Co" });
    const { cycleId } = await quickCapture(db.runtime, founder, { title: "Synthetic Accelerator Programme", sourceUrl: "https://example.invalid/acc" });
    await addStartupDetail(db.runtime, founder, "participation", { startupId: id, cycleId, outcome: "participant" });
    await expect(addStartupDetail(db.runtime, founder, "participation", { startupId: id, cycleId, outcome: "participant" })).rejects.toBeInstanceOf(ValidationError);
    await addStartupDetail(db.runtime, founder, "participation", { startupId: id, cycleId, outcome: "winner" });
    expect((await getStartup(db.runtime, id))!.participation.map((p) => p.outcome).sort()).toEqual(["participant", "winner"]);
  });
});

describe("funding reports", () => {
  it("creates with a reused publisher, validates the period, and blocks stale edits", async () => {
    const { id } = await saveReport(db.runtime, founder, { title: "Synthetic Africa Funding Report 2025", publisherName: "Synthetic Research Desk", periodStart: "2025-01-01", periodEnd: "2025-12-31" });
    const { id: id2 } = await saveReport(db.runtime, founder, { title: "Synthetic Quarterly Note", publisherName: "synthetic research desk" });
    const [r1, r2] = [(await getReport(db.runtime, id))!.report, (await getReport(db.runtime, id2))!.report];
    expect(r1.publisher_id).toBe(r2.publisher_id);
    await expect(saveReport(db.runtime, founder, { title: "Bad period", periodStart: "2025-12-31", periodEnd: "2025-01-01" })).rejects.toBeInstanceOf(ValidationError);
    await saveReport(db.runtime, founder, { id, version: r1.version, title: "Synthetic Africa Funding Report 2025", publisherName: "Synthetic Research Desk", methodology: "Survey of disclosed deals" });
    await expect(saveReport(db.runtime, founder, { id, version: r1.version, title: "Stale" })).rejects.toBeInstanceOf(ConflictError);
    expect((await listReports(db.runtime, { q: "Synthetic Research Desk" })).total).toBe(2);
  });

  it("keeps published statistics as published and preserves superseded editions unchanged", async () => {
    const { id } = await saveReport(db.runtime, founder, { title: "Synthetic Venture Review" });
    await addStatistic(db.runtime, founder, { reportId: id, metric: "Total disclosed funding", value: "1234567.5", unit: "USD", currency: "usd" });
    await addStatistic(db.runtime, founder, { reportId: id, metric: "Deal count", unit: "deals" }); // value not given stays null
    await expect(addStatistic(db.runtime, founder, { reportId: id, metric: "Bad", value: "lots", unit: "x" })).rejects.toBeInstanceOf(ValidationError);
    const v = (await getReport(db.runtime, id))!.report.version;
    const { id: next } = await newReportRevision(db.runtime, founder, { id, version: v });
    await expect(newReportRevision(db.runtime, founder, { id, version: v })).rejects.toBeInstanceOf(ValidationError);
    const old = (await getReport(db.runtime, id))!;
    expect(old.report.report_status).toBe("superseded");
    expect(old.statistics.map((s) => [s.metric, s.value, s.currency])).toEqual([["Deal count", null, null], ["Total disclosed funding", "1234567.5000", "USD"]]);
    await expect(addStatistic(db.runtime, founder, { reportId: id, metric: "Late figure", value: "1", unit: "USD" })).rejects.toBeInstanceOf(ValidationError);
    await expect(saveReport(db.runtime, founder, { id, version: old.report.version, title: "Rewrite history" })).rejects.toBeInstanceOf(ValidationError);
    const fresh = (await getReport(db.runtime, next))!;
    expect(fresh.report).toMatchObject({ report_status: "current", supersedes_id: id, title: "Synthetic Venture Review" });
    expect(fresh.statistics).toHaveLength(0);
    expect(fresh.editions.map((e) => e.id)).toEqual([id, next]);
    expect((await getReport(db.runtime, id))!.editions.map((e) => e.id)).toEqual([id, next]);
    expect((await listReports(db.runtime, { q: "Synthetic Venture Review", type: "current" })).total).toBe(1);
  });

  it("returns null for unknown or malformed ids", async () => {
    expect(await getReport(db.runtime, "not-a-uuid")).toBeNull();
    expect(await getStartup(db.runtime, crypto.randomUUID())).toBeNull();
  });
});
