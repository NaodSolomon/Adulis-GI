// Category: REAL PostgreSQL. AGI-L1-007 applications, calendar placement and dashboard metrics (synthetic data).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { changeApplicationStatus, createApplication, getApplication, listApplications, recordSubmission, updateApplication } from "@/server/data/applications";
import { monthItems, upcomingItems } from "@/server/data/calendar";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import { dashboardMetrics } from "@/server/data/dashboard";
import { createInvestor } from "@/server/data/directories";
import { addChild, assessOpportunity, getOpportunity, quickCapture, setArchived } from "@/server/data/opportunities";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let a: string;
let b: string;
const addisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const plus = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);

async function founder(email: string) {
  const [r] = await db.owner<{ id: string }[]>`insert into agi.account (auth_subject, email) values (gen_random_uuid(), ${email}) returning id`;
  return r!.id;
}
const capture = async (title: string) => (await quickCapture(db.runtime, a, { title, sourceUrl: "https://example.invalid/w" })).cycleId;
const ver = async (id: string) => Number((await getApplication(db.runtime, id))!.application.version);

beforeAll(async () => {
  db = await createTestDb();
  a = await founder("flow-a@example.invalid");
  b = await founder("flow-b@example.invalid");
});
afterAll(async () => {
  await db?.drop();
});

describe("applications", () => {
  it("starts as shortlisted, never counts as submitted without an explicit record, and keeps full history", async () => {
    const cycleId = await capture("Synthetic Application Programme");
    const { id } = await createApplication(db.runtime, a, { cycleId, assigneeId: b, internalDeadline: plus(addisToday(), 5) });
    await expect(createApplication(db.runtime, a, { cycleId })).rejects.toBeInstanceOf(ValidationError); // one per cycle
    await expect(createApplication(db.runtime, a, { cycleId: crypto.randomUUID() })).rejects.toBeInstanceOf(NotFoundError);
    await expect(changeApplicationStatus(db.runtime, a, { id, version: await ver(id), status: "submitted" })).rejects.toBeInstanceOf(ValidationError);
    await expect(changeApplicationStatus(db.runtime, a, { id, version: await ver(id), status: "accepted" })).rejects.toBeInstanceOf(ValidationError);
    await changeApplicationStatus(db.runtime, b, { id, version: await ver(id), status: "preparing", reason: "Drafting" });
    await changeApplicationStatus(db.runtime, b, { id, version: await ver(id), status: "ready" });
    expect((await dashboardMetrics(db.runtime)).submitted).toBe(0);
    await expect(recordSubmission(db.runtime, a, { id, version: await ver(id), submittedOn: plus(addisToday(), 2) })).rejects.toBeInstanceOf(ValidationError); // future
    await expect(recordSubmission(db.runtime, a, { id, version: 1 })).rejects.toBeInstanceOf(ValidationError); // stale + no date
    await recordSubmission(db.runtime, a, { id, version: await ver(id), submittedOn: addisToday(), reference: "SYN-001" });
    await changeApplicationStatus(db.runtime, a, { id, version: await ver(id), status: "interview" });
    await changeApplicationStatus(db.runtime, a, { id, version: await ver(id), status: "rejected", reason: "Not selected" });
    await expect(changeApplicationStatus(db.runtime, a, { id, version: await ver(id), status: "preparing" })).rejects.toBeInstanceOf(ValidationError);
    await expect(recordSubmission(db.runtime, a, { id, version: await ver(id), submittedOn: addisToday() })).rejects.toBeInstanceOf(ValidationError);
    const d = (await getApplication(db.runtime, id))!;
    expect(d.application).toMatchObject({ status: "rejected", assignee: "flow-b@example.invalid" });
    expect(d.events.map((e) => `${e.from_status ?? "-"}>${e.to_status}`).reverse()).toEqual(["->shortlisted", "shortlisted>preparing", "preparing>ready", "ready>submitted", "submitted>interview", "interview>rejected"]);
    expect(d.submissions).toHaveLength(1);
    expect(d.submissions[0]).toMatchObject({ reference: "SYN-001", recorder: "flow-a@example.invalid" });
    // History rows are append-only.
    await expect(db.runtime`update agi.application_status_event set reason = 'x' where application_id = ${id}`).rejects.toMatchObject({ code: "42501" });
    await expect(db.runtime`delete from agi.application_submission where application_id = ${id}`).rejects.toMatchObject({ code: "42501" });
  });

  it("validates assignment and detects concurrent edits", async () => {
    const { id } = await createApplication(db.runtime, a, { cycleId: await capture("Synthetic Assignment Programme") });
    await expect(updateApplication(db.runtime, a, { id, version: await ver(id), assigneeId: crypto.randomUUID() })).rejects.toBeInstanceOf(ValidationError);
    const v = await ver(id);
    await updateApplication(db.runtime, a, { id, version: v, assigneeId: a, notes: "Synthetic plan" });
    await expect(updateApplication(db.runtime, b, { id, version: v, assigneeId: b })).rejects.toBeInstanceOf(ConflictError);
    expect((await listApplications(db.runtime, { assignee: a })).rows.map((r) => r.programme)).toContain("Synthetic Assignment Programme");
    expect((await listApplications(db.runtime, { status: "accepted" })).total).toBe(0);
  });
});

describe("calendar", () => {
  it("places exact events on their Addis Ababa date, keeps date-only dates, lists month-only dates without a day, and excludes archived records", async () => {
    const cycleId = await capture("Synthetic Calendar Programme");
    // 23:30 on 30 April 2027 in Paris = 00:30 on 1 May in Addis Ababa.
    await addChild(db.runtime, a, "event", { cycleId, kind: "deadline", title: "Final deadline", date: "2027-04-30", time: "23:30", timezone: "Europe/Paris" });
    await addChild(db.runtime, a, "event", { cycleId, kind: "opening", title: "Applications open", date: "2027-05-10" });
    await db.owner`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_year, event_month, created_by) values (${cycleId}, 'result', 'Results', 'month', 2027, 5, ${a})`;
    const { id: app } = await createApplication(db.runtime, a, { cycleId, internalDeadline: "2027-05-03" });
    const may = await monthItems(db.runtime, { year: 2027, month: 5 });
    expect(may.dated.map((e) => [e.date, e.kind, e.precision, e.official])).toEqual([
      ["2027-05-01", "deadline", "exact", true],
      ["2027-05-03", "internal_deadline", "date", false],
      ["2027-05-10", "opening", "date", true],
    ]);
    expect(may.dated[0]!.source_timezone).toBe("Europe/Paris");
    expect(may.dated[1]!.application_id).toBe(app);
    expect(may.undated.map((e) => [e.kind, e.precision, e.date])).toEqual([["result", "month", null]]);
    expect((await monthItems(db.runtime, { year: 2027, month: 4 })).dated).toHaveLength(0); // not on 30 April
    const c = (await getOpportunity(db.runtime, cycleId))!.cycle;
    await setArchived(db.runtime, a, { cycleId, cycleVersion: c.version, archived: true });
    expect((await monthItems(db.runtime, { year: 2027, month: 5 })).dated).toHaveLength(0);
  });

  it("lists upcoming dated items in order from today", async () => {
    const cycleId = await capture("Synthetic Upcoming Programme");
    const today = addisToday();
    await addChild(db.runtime, a, "event", { cycleId, kind: "deadline", title: "Deadline", date: plus(today, 12) });
    await addChild(db.runtime, a, "event", { cycleId, kind: "interview", title: "Interview", date: plus(today, 3) });
    await addChild(db.runtime, a, "event", { cycleId, kind: "deadline", title: "Old deadline", date: plus(today, -2) });
    const items = (await upcomingItems(db.runtime, today, 30)).filter((e) => e.programme === "Synthetic Upcoming Programme");
    expect(items.map((e) => [e.kind, e.date])).toEqual([["interview", plus(today, 3)], ["deadline", plus(today, 12)]]);
  });
});

describe("dashboard", () => {
  it("counts exactly what is stored", async () => {
    const before = await dashboardMetrics(db.runtime);
    const id = await capture("Synthetic Metric Programme");
    const c = (await getOpportunity(db.runtime, id))!.cycle;
    await assessOpportunity(db.runtime, a, { cycleId: id, version: c.version, priority: "high", eligibility: "eligible", verification: "verified" });
    await db.owner`update agi.program_cycle set status = 'open' where id = ${id}`;
    await addChild(db.runtime, a, "event", { cycleId: id, kind: "deadline", title: "Deadline", date: plus(addisToday(), 10) });
    await createInvestor(db.runtime, a, { name: "Synthetic Metric Investor" });
    const after = await dashboardMetrics(db.runtime);
    expect(after.opportunities - before.opportunities).toBe(1);
    expect(after.open - before.open).toBe(1);
    expect(after.eligible - before.eligible).toBe(1);
    expect(after.highPriority - before.highPriority).toBe(1);
    expect(after.upcoming30 - before.upcoming30).toBe(1);
    expect(after.needsResearch - before.needsResearch).toBe(0); // assessment cleared needs-research
    expect(after.investors - before.investors).toBe(1);
    const [{ n }] = (await db.owner`select count(*)::int as n from agi.program_cycle where archived_at is null`) as unknown as [{ n: number }];
    expect(after.opportunities).toBe(n);
    expect(after.recent[0]).toMatchObject({ kind: "Investor", title: "Synthetic Metric Investor" });
  });
});
