// Manual application tracking (AGI-L1-007): one application per cycle, append-only status events and submission
// records, founder assignment and internal deadlines. No reminders, notifications or external submission.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import { APPLICATION_STATUSES, canRecordSubmission, transitionError, type ApplicationStatus } from "@/lib/application-rules";
import { assertUpdated, emptyToNull, NotFoundError, optionalDate, optionalText, parseOrThrow, uuid, ValidationError, version, withFounder } from "./common";

export const PAGE_SIZE = 25;
const assignee = z.preprocess(emptyToNull, uuid.nullable());

async function assertFounder(tx: import("./common").Tx, id: string | null) {
  if (!id) return;
  const [a] = await tx`select 1 from agi.account where id = ${id} and status = 'active'`;
  if (!a) throw new ValidationError({ assigneeId: "Choose an active founder." });
}

export async function activeFounders(sql: Sql) {
  return sql<{ id: string; email: string }[]>`select id, email from agi.account where status = 'active' order by email`;
}

/** Starts tracking: status "shortlisted". Shortlisting is never a submission. */
export async function createApplication(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const v = parseOrThrow(z.object({ cycleId: uuid, assigneeId: assignee, internalDeadline: optionalDate }), input);
  return withFounder(sql, actor, async (tx) => {
    const [c] = await tx<{ archived_at: Date | null }[]>`select archived_at from agi.program_cycle where id = ${v.cycleId}`;
    if (!c) throw new NotFoundError();
    if (c.archived_at) throw new ValidationError({ cycleId: "Restore the opportunity before tracking an application." });
    await assertFounder(tx, v.assigneeId);
    const [a] = await tx<{ id: string }[]>`
      insert into agi.application (cycle_id, assignee_id, internal_deadline, created_by) values (${v.cycleId}, ${v.assigneeId}, ${v.internalDeadline}, ${actor})
      on conflict (cycle_id) do nothing returning id`;
    if (!a) throw new ValidationError({ cycleId: "An application for this cycle is already tracked." });
    await tx`insert into agi.application_status_event (application_id, from_status, to_status, actor_id) values (${a.id}, null, 'shortlisted', ${actor})`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "application.created", targetType: "application", targetId: a.id, outcome: "success" });
    return { id: a.id };
  });
}

export async function updateApplication(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, assigneeId: assignee, internalDeadline: optionalDate, notes: optionalText(10_000) }), input);
  await withFounder(sql, actor, async (tx) => {
    await assertFounder(tx, v.assigneeId);
    await assertUpdated(await tx`update agi.application set assignee_id = ${v.assigneeId}, internal_deadline = ${v.internalDeadline}, notes = ${v.notes}, updated_by = ${actor}
                                 where id = ${v.id} and version = ${v.version}`);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "application.updated", targetType: "application", targetId: v.id, outcome: "success" });
  });
}

async function lockApplication(tx: import("./common").Tx, id: string, expectedVersion: number) {
  const [a] = await tx<{ status: ApplicationStatus; version: number; submissions: number }[]>`
    select status, version, (select count(*) from agi.application_submission s where s.application_id = a.id)::int as submissions
      from agi.application a where id = ${id} for update`;
  if (!a) throw new NotFoundError();
  if (a.version !== expectedVersion) throw new ValidationError({ status: "This application changed since you opened it. Reload and try again." });
  return a;
}

export async function changeApplicationStatus(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, status: z.enum(APPLICATION_STATUSES), reason: optionalText(2000) }), input);
  await withFounder(sql, actor, async (tx) => {
    const a = await lockApplication(tx, v.id, v.version);
    const err = transitionError(a.status, v.status, a.submissions > 0);
    if (err) throw new ValidationError({ status: err });
    await tx`update agi.application set status = ${v.status}, updated_by = ${actor} where id = ${v.id}`;
    await tx`insert into agi.application_status_event (application_id, from_status, to_status, actor_id, reason) values (${v.id}, ${a.status}, ${v.status}, ${actor}, ${v.reason})`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "application.status_changed", targetType: "application", targetId: v.id, outcome: "success" });
  });
}

/** The explicit record that Adulis submitted (date and optional reference). Moves a pre-submission application to "submitted". */
export async function recordSubmission(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, submittedOn: optionalDate, reference: optionalText(300) }).refine((x) => !!x.submittedOn, { path: ["submittedOn"], message: "Enter the date the application was submitted." }), input);
  await withFounder(sql, actor, async (tx) => {
    const a = await lockApplication(tx, v.id, v.version);
    if (!canRecordSubmission(a.status)) throw new ValidationError({ submittedOn: "A submission can't be recorded after an outcome." });
    const [today] = await tx<{ d: string }[]>`select (now() at time zone 'Africa/Addis_Ababa')::date::text as d`;
    if (v.submittedOn! > today!.d) throw new ValidationError({ submittedOn: "A submission date can't be in the future." });
    await tx`insert into agi.application_submission (application_id, submitted_on, reference, recorded_by) values (${v.id}, ${v.submittedOn}, ${v.reference}, ${actor})`;
    if (a.status !== "submitted") {
      await tx`update agi.application set status = 'submitted', updated_by = ${actor} where id = ${v.id}`;
      await tx`insert into agi.application_status_event (application_id, from_status, to_status, actor_id, reason) values (${v.id}, ${a.status}, 'submitted', ${actor}, 'Submission recorded')`;
    } else {
      await tx`update agi.application set updated_by = ${actor} where id = ${v.id}`; // bumps the version
    }
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "application.submission_recorded", targetType: "application", targetId: v.id, outcome: "success" });
  });
}

export async function applicationForCycle(sql: Sql, cycleId: string) {
  if (!uuid.safeParse(cycleId).success) return null;
  const [a] = await sql<{ id: string; status: string }[]>`select id, status from agi.application where cycle_id = ${cycleId}`;
  return a ?? null;
}

export async function getApplication(sql: Sql, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [application] = await sql`
    select a.*, a.internal_deadline::text as internal_deadline, m.name as programme, c.cycle_label, c.id as cycle_id, f.email as assignee
      from agi.application a join agi.program_cycle c on c.id = a.cycle_id join agi.opportunity_master m on m.id = c.master_id
      left join agi.account f on f.id = a.assignee_id
     where a.id = ${id}`;
  if (!application) return null;
  const [events, submissions] = await Promise.all([
    sql`select e.*, f.email as actor from agi.application_status_event e left join agi.account f on f.id = e.actor_id where e.application_id = ${id} order by e.at desc, e.id`,
    sql`select s.*, s.submitted_on::text as submitted_on, f.email as recorder from agi.application_submission s left join agi.account f on f.id = s.recorded_by where s.application_id = ${id} order by s.submitted_on desc, s.recorded_at desc`,
  ]);
  return { application, events, submissions };
}

const listInput = z.object({
  status: z.preprocess(emptyToNull, z.enum(APPLICATION_STATUSES).nullable()).default(null),
  assignee: z.preprocess(emptyToNull, uuid.nullable()).default(null),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export async function listApplications(sql: Sql, input: unknown) {
  const f = parseOrThrow(listInput, input);
  const rows = await sql<{ id: string; status: string; programme: string; cycle_label: string; cycle_id: string; assignee: string | null; internal_deadline: string | null; next_deadline: string | null; last_submitted: string | null; total: number }[]>`
    select a.id, a.status, m.name as programme, c.cycle_label, c.id as cycle_id, f.email as assignee, a.internal_deadline::text as internal_deadline,
           (select min(coalesce(e.event_date, (e.starts_at at time zone 'Africa/Addis_Ababa')::date))::text from agi.calendar_event e
             where e.cycle_id = c.id and e.kind = 'deadline' and e.archived_at is null
               and coalesce(e.event_date, (e.starts_at at time zone 'Africa/Addis_Ababa')::date) >= (now() at time zone 'Africa/Addis_Ababa')::date) as next_deadline,
           (select max(s.submitted_on)::text from agi.application_submission s where s.application_id = a.id) as last_submitted,
           count(*) over ()::int as total
      from agi.application a join agi.program_cycle c on c.id = a.cycle_id join agi.opportunity_master m on m.id = c.master_id
      left join agi.account f on f.id = a.assignee_id
     where a.archived_at is null
       and (${f.status}::text is null or a.status::text = ${f.status})
       and (${f.assignee}::uuid is null or a.assignee_id = ${f.assignee}::uuid)
     order by a.updated_at desc, a.id
     limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { rows, total: rows[0]?.total ?? 0, page: f.page };
}
