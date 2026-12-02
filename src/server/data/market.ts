// Startup intelligence and funding report directories (AGI-L1-004). Manual records only. No invented valuations,
// amounts or statistics; one funding transaction per economic event; published report statistics kept separate from
// anything derived from the database.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import {
  assertUpdated, emptyToNull, NotFoundError, optionalCountry, optionalCurrency, optionalDate, optionalMoney, optionalText, optionalUrl,
  parseOrThrow, requiredText, uuid, ValidationError, version, withFounder,
} from "./common";

export const OPERATING_STATUS = ["active", "inactive", "acquired", "shut_down", "unknown"] as const;
export const FUNDING_STAGES = ["idea", "pre_seed", "seed", "series_a", "series_b", "series_c_plus", "growth", "public", "not_applicable", "unknown"] as const;
export const STARTUP_EVENT_KINDS = ["founded", "launch", "expansion", "acquisition", "pivot", "award", "accelerator", "inactive", "shutdown", "other"] as const;
export const TRANSACTION_KINDS = ["equity", "grant", "debt", "convertible", "prize", "other", "unknown"] as const;
export const TRANSACTION_STATUS = ["announced", "closed", "reported", "cancelled", "unknown"] as const;
export const AMOUNT_BASIS = ["standalone", "incremental", "cumulative", "target", "unknown"] as const;
export const PARTICIPANT_ROLES = ["lead", "participant", "unknown"] as const;
export const OUTCOMES = ["applicant", "participant", "finalist", "winner", "awardee", "alumni", "unknown"] as const;
export const REPORT_STATUS = ["current", "superseded", "retracted"] as const;
export const DATE_PRECISION = ["date", "month", "year", "unknown"] as const;
export const PAGE_SIZE = 25;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const listInput = z.object({
  q: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 200) : ""), z.string()).default(""),
  type: z.preprocess(emptyToNull, z.string().max(40).nullable()).default(null),
  archived: z.preprocess((v) => v === "1" || v === "true", z.boolean()).default(false),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

/** A partial date: the stored date is the first day of the known period; precision says what is actually known. */
const partialDate = z.object({ date: optionalDate, precision: z.enum(DATE_PRECISION).default("unknown") }).transform((v, ctx) => {
  if (v.precision === "unknown") return { date: null, precision: "unknown" as const };
  if (!v.date) {
    ctx.addIssue({ code: "custom", path: ["date"], message: "Enter a date, or set the precision to unknown." });
    return z.NEVER;
  }
  const d = v.precision === "year" ? `${v.date.slice(0, 4)}-01-01` : v.precision === "month" ? `${v.date.slice(0, 7)}-01` : v.date;
  return { date: d, precision: v.precision };
});

// ---------------- Startups ----------------
export const startupSchema = z.object({
  name: requiredText(300),
  website: optionalUrl,
  foundedYear: z.preprocess(emptyToNull, z.coerce.number().int().min(1800).max(2200).nullable()),
  countryCode: optionalCountry,
  sector: optionalText(200),
  description: optionalText(10000),
  businessModel: optionalText(5000),
  operatingStatus: z.enum(OPERATING_STATUS).default("unknown"),
  fundingStage: z.enum(FUNDING_STAGES).default("unknown"),
  relevance: z.enum(["high", "medium", "low", "not_relevant", "unknown"]).default("unknown"),
});

export async function saveStartup(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const raw = input as { id?: string };
  const v = parseOrThrow(startupSchema, input);
  return withFounder(sql, actor, async (tx) => {
    if (raw.id) {
      const e = parseOrThrow(z.object({ id: uuid, version }), input);
      await assertUpdated(await tx`
        update agi.startup set name = ${v.name}, website = ${v.website}, founded_year = ${v.foundedYear}, country_code = ${v.countryCode},
          sector = ${v.sector}, description = ${v.description}, business_model = ${v.businessModel}, operating_status = ${v.operatingStatus},
          funding_stage = ${v.fundingStage}, relevance = ${v.relevance}, updated_by = ${actor}
        where id = ${e.id} and version = ${e.version}`);
      await recordAudit(tx, { actorType: "account", actorId: actor, action: "startup.updated", targetType: "startup", targetId: e.id, outcome: "success" });
      return { id: e.id };
    }
    const [s] = await tx<{ id: string }[]>`
      insert into agi.startup (name, website, founded_year, country_code, sector, description, business_model, operating_status, funding_stage, relevance, created_by)
      values (${v.name}, ${v.website}, ${v.foundedYear}, ${v.countryCode}, ${v.sector}, ${v.description}, ${v.businessModel}, ${v.operatingStatus}, ${v.fundingStage}, ${v.relevance}, ${actor})
      returning id`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "startup.created", targetType: "startup", targetId: s!.id, outcome: "success" });
    return { id: s!.id };
  });
}

const eventSchema = z.object({ startupId: uuid, kind: z.enum(STARTUP_EVENT_KINDS), description: optionalText(2000) }).and(z.object({ date: optionalDate, precision: z.enum(DATE_PRECISION).default("unknown") }));
const participationSchema = z.object({ startupId: uuid, cycleId: uuid, outcome: z.enum(OUTCOMES).default("unknown") });

export const transactionSchema = z.object({
  startupId: uuid,
  kind: z.enum(TRANSACTION_KINDS).default("unknown"),
  stage: z.enum(FUNDING_STAGES).default("unknown"),
  status: z.enum(TRANSACTION_STATUS).default("unknown"),
  amount: optionalMoney,
  currency: optionalCurrency,
  amountBasis: z.enum(AMOUNT_BASIS).default("unknown"),
  cycleId: z.preprocess(emptyToNull, uuid.nullable()),
  description: optionalText(2000),
}).superRefine((v, ctx) => {
  if (v.amount && !v.currency) ctx.addIssue({ code: "custom", path: ["currency"], message: "A currency is required with an amount." });
});
const participantSchema = z.object({ transactionId: uuid, investorId: uuid, role: z.enum(PARTICIPANT_ROLES).default("unknown"), disclosedAmount: optionalMoney });

export async function addStartupDetail(sql: Sql, actor: string, kind: "event" | "participation" | "transaction" | "participant", input: unknown): Promise<void> {
  await withFounder(sql, actor, async (tx) => {
    let target: string;
    if (kind === "event") {
      const v = parseOrThrow(eventSchema, input);
      const d = parseOrThrow(partialDate, { date: v.date, precision: v.precision });
      target = v.startupId;
      await tx`insert into agi.startup_event (startup_id, kind, event_date, date_precision, description) values (${v.startupId}, ${v.kind}, ${d.date}, ${d.precision}, ${v.description})`;
    } else if (kind === "participation") {
      const v = parseOrThrow(participationSchema, input);
      target = v.startupId;
      const r = await tx`insert into agi.startup_participation (startup_id, cycle_id, outcome) values (${v.startupId}, ${v.cycleId}, ${v.outcome}) on conflict do nothing`;
      if (r.count === 0) throw new ValidationError({ cycleId: "This participation is already recorded." });
    } else if (kind === "transaction") {
      const v = parseOrThrow(transactionSchema, input);
      const d = parseOrThrow(partialDate, { date: (input as Record<string, unknown>).date, precision: (input as Record<string, unknown>).precision });
      target = v.startupId;
      await tx`insert into agi.funding_transaction (startup_id, kind, stage, status, amount, currency, amount_basis, announced_on, date_precision, cycle_id, description, created_by)
               values (${v.startupId}, ${v.kind}, ${v.stage}, ${v.status}, ${v.amount}, ${v.currency}, ${v.amountBasis}, ${d.date}, ${d.precision}, ${v.cycleId}, ${v.description}, ${actor})`;
    } else {
      const v = parseOrThrow(participantSchema, input);
      const [t] = await tx<{ startup_id: string }[]>`select startup_id from agi.funding_transaction where id = ${v.transactionId}`;
      if (!t) throw new NotFoundError();
      target = t.startup_id;
      try {
        await tx`insert into agi.transaction_participant (transaction_id, investor_id, role, disclosed_amount) values (${v.transactionId}, ${v.investorId}, ${v.role}, ${v.disclosedAmount})`;
      } catch (e) {
        if ((e as { code?: string }).code === "23505") throw new ValidationError({ investorId: "This investor is already linked to this funding event." });
        throw e;
      }
    }
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `startup.${kind}_added`, targetType: "startup", targetId: target, outcome: "success" });
  });
}

export async function removeStartupDetail(sql: Sql, actor: string, kind: "event" | "participation" | "participant", input: unknown): Promise<void> {
  await withFounder(sql, actor, async (tx) => {
    let r: { count: number };
    let startupId: string;
    if (kind === "event") {
      const v = parseOrThrow(z.object({ startupId: uuid, id: uuid }), input);
      startupId = v.startupId;
      r = await tx`delete from agi.startup_event where id = ${v.id} and startup_id = ${v.startupId}`;
    } else if (kind === "participation") {
      const v = parseOrThrow(participationSchema, input);
      startupId = v.startupId;
      r = await tx`delete from agi.startup_participation where startup_id = ${v.startupId} and cycle_id = ${v.cycleId} and outcome = ${v.outcome}`;
    } else {
      const v = parseOrThrow(z.object({ startupId: uuid, transactionId: uuid, investorId: uuid }), input);
      startupId = v.startupId;
      r = await tx`delete from agi.transaction_participant p using agi.funding_transaction t
                   where p.transaction_id = t.id and t.startup_id = ${v.startupId} and p.transaction_id = ${v.transactionId} and p.investor_id = ${v.investorId}`;
    }
    if (r.count !== 1) throw new NotFoundError();
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `startup.${kind}_removed`, targetType: "startup", targetId: startupId, outcome: "success" });
  });
}

export async function listStartups(sql: Sql, input: unknown) {
  const f = parseOrThrow(listInput, input);
  const rows = await sql<{ id: string; name: string; country_code: string | null; sector: string | null; operating_status: string; funding_stage: string; relevance: string; total: number }[]>`
    select s.id, s.name, s.country_code, s.sector, s.operating_status, s.funding_stage, s.relevance, count(*) over ()::int as total
      from agi.startup s
     where (${f.archived} and s.archived_at is not null or not ${f.archived} and s.archived_at is null)
       and (${f.q} = '' or s.name ilike ${like(f.q)} or s.sector ilike ${like(f.q)} or s.description ilike ${like(f.q)})
       and (${f.type}::text is null or s.operating_status::text = ${f.type})
     order by s.normalized_name, s.id
     limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { rows, total: rows[0]?.total ?? 0, page: f.page };
}

export async function getStartup(sql: Sql, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [startup] = await sql`select * from agi.startup where id = ${id}`;
  if (!startup) return null;
  const [events, transactions, participants, participation, totals, evidence] = await Promise.all([
    sql`select * from agi.startup_event where startup_id = ${id} order by event_date nulls last, kind`,
    sql`select t.*, m.name as cycle_programme from agi.funding_transaction t left join agi.program_cycle c on c.id = t.cycle_id left join agi.opportunity_master m on m.id = c.master_id
         where t.startup_id = ${id} and t.archived_at is null order by t.announced_on desc nulls last, t.created_at`,
    sql`select p.*, i.name as investor from agi.transaction_participant p join agi.investor i on i.id = p.investor_id join agi.funding_transaction t on t.id = p.transaction_id where t.startup_id = ${id} order by i.normalized_name`,
    sql`select sp.*, c.cycle_label, m.name as programme from agi.startup_participation sp join agi.program_cycle c on c.id = sp.cycle_id join agi.opportunity_master m on m.id = c.master_id where sp.startup_id = ${id} order by m.name`,
    // Disclosed standalone amounts only, per currency: cumulative/incremental/target figures are never added up.
    sql`select currency, sum(amount)::text as total, count(*)::int as events from agi.funding_transaction
         where startup_id = ${id} and archived_at is null and amount is not null and amount_basis = 'standalone' and status <> 'cancelled' group by currency order by currency`,
    sql`select e.id, e.excerpt, e.verification, s.id as source_id, s.title, s.url from agi.evidence e join agi.knowledge_source s on s.id = e.source_id where e.startup_id = ${id} and e.archived_at is null order by e.created_at`,
  ]);
  return { startup, events, transactions, participants, participation, totals, evidence };
}

/** Picker data for linking cycles and investors. */
export async function pickers(sql: Sql) {
  const [cycles, investors] = await Promise.all([
    sql<{ id: string; label: string }[]>`select c.id, m.name || ' · ' || c.cycle_label as label from agi.program_cycle c join agi.opportunity_master m on m.id = c.master_id where c.archived_at is null order by m.normalized_name, c.cycle_label limit 500`,
    sql<{ id: string; label: string }[]>`select id, name as label from agi.investor where archived_at is null order by normalized_name limit 500`,
  ]);
  return { cycles, investors };
}

// ---------------- Funding reports ----------------
export const reportSchema = z.object({
  title: requiredText(300),
  publisherName: optionalText(300),
  publishedOn: optionalDate,
  periodStart: optionalDate,
  periodEnd: optionalDate,
  methodology: optionalText(10000),
  url: optionalUrl,
}).superRefine((v, ctx) => {
  if (v.periodStart && v.periodEnd && v.periodStart > v.periodEnd) ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "The period must end on or after its start." });
});

async function publisherId(tx: import("./common").Tx, actor: string, name: string | null): Promise<string | null> {
  if (!name) return null;
  const [o] = await tx<{ id: string }[]>`select id from agi.organization where normalized_name = lower(regexp_replace(btrim(${name}), '\\s+', ' ', 'g')) and archived_at is null limit 1`;
  if (o) return o.id;
  const [n] = await tx<{ id: string }[]>`insert into agi.organization (name, created_by) values (${name}, ${actor}) returning id`;
  return n!.id;
}

export async function saveReport(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const raw = input as { id?: string };
  const v = parseOrThrow(reportSchema, input);
  return withFounder(sql, actor, async (tx) => {
    const pub = await publisherId(tx, actor, v.publisherName);
    if (raw.id) {
      const e = parseOrThrow(z.object({ id: uuid, version }), input);
      const [cur] = await tx<{ report_status: string }[]>`select report_status from agi.funding_report where id = ${e.id}`;
      if (!cur) throw new NotFoundError();
      if (cur.report_status !== "current") throw new ValidationError({ form: "A superseded or retracted edition is kept as published and cannot be edited." });
      await assertUpdated(await tx`
        update agi.funding_report set title = ${v.title}, publisher_id = ${pub}, published_on = ${v.publishedOn}, period_start = ${v.periodStart},
          period_end = ${v.periodEnd}, methodology = ${v.methodology}, url = ${v.url}, updated_by = ${actor}
        where id = ${e.id} and version = ${e.version}`);
      await recordAudit(tx, { actorType: "account", actorId: actor, action: "report.updated", targetType: "funding_report", targetId: e.id, outcome: "success" });
      return { id: e.id };
    }
    const [r] = await tx<{ id: string }[]>`
      insert into agi.funding_report (title, publisher_id, published_on, period_start, period_end, methodology, url, created_by)
      values (${v.title}, ${pub}, ${v.publishedOn}, ${v.periodStart}, ${v.periodEnd}, ${v.methodology}, ${v.url}, ${actor}) returning id`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "report.created", targetType: "funding_report", targetId: r!.id, outcome: "success" });
    return { id: r!.id };
  });
}

/** A new edition supersedes the old one; the old report and its statistics are kept unchanged as history. */
export async function newReportRevision(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const v = parseOrThrow(z.object({ id: uuid, version }), input);
  return withFounder(sql, actor, async (tx) => {
    const [old] = await tx`select * from agi.funding_report where id = ${v.id} and version = ${v.version} and report_status = 'current' for update`;
    if (!old) throw new ValidationError({ form: "Only the current edition can be revised, and it must not have changed since you opened it." });
    const [n] = await tx<{ id: string }[]>`
      insert into agi.funding_report (title, publisher_id, published_on, period_start, period_end, methodology, url, supersedes_id, created_by)
      values (${old.title}, ${old.publisher_id}, null, ${old.period_start}, ${old.period_end}, ${old.methodology}, ${old.url}, ${old.id}, ${actor}) returning id`;
    await tx`update agi.funding_report set report_status = 'superseded', updated_by = ${actor} where id = ${old.id}`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "report.revised", targetType: "funding_report", targetId: n!.id, outcome: "success" });
    return { id: n!.id };
  });
}

const statisticSchema = z.object({
  reportId: uuid,
  metric: requiredText(200),
  value: z.preprocess(emptyToNull, z.string().regex(/^-?\d{1,20}(\.\d{1,4})?$/, "Use a number with up to 4 decimals.").nullable()),
  unit: requiredText(40),
  currency: optionalCurrency,
  periodStart: optionalDate,
  periodEnd: optionalDate,
  scope: optionalText(500),
});

export async function addStatistic(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(statisticSchema, input);
  await withFounder(sql, actor, async (tx) => {
    const [r] = await tx`select report_status from agi.funding_report where id = ${v.reportId}`;
    if (!r) throw new NotFoundError();
    if (r.report_status !== "current") throw new ValidationError({ metric: "Statistics of a superseded edition are kept as published; add them to the current edition." });
    await tx`insert into agi.report_statistic (report_id, metric, value, unit, currency, period_start, period_end, scope)
             values (${v.reportId}, ${v.metric}, ${v.value}, ${v.unit}, ${v.currency}, ${v.periodStart}, ${v.periodEnd}, ${v.scope})`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "report.statistic_added", targetType: "funding_report", targetId: v.reportId, outcome: "success" });
  });
}

export async function listReports(sql: Sql, input: unknown) {
  const f = parseOrThrow(listInput, input);
  const rows = await sql<{ id: string; title: string; publisher: string | null; published_on: string | null; period_start: string | null; period_end: string | null; report_status: string; total: number }[]>`
    select r.id, r.title, o.name as publisher, r.published_on::text, r.period_start::text, r.period_end::text, r.report_status, count(*) over ()::int as total
      from agi.funding_report r left join agi.organization o on o.id = r.publisher_id
     where (${f.archived} and r.archived_at is not null or not ${f.archived} and r.archived_at is null)
       and (${f.q} = '' or r.title ilike ${like(f.q)} or o.name ilike ${like(f.q)})
       and (${f.type}::text is null or r.report_status::text = ${f.type})
     order by r.published_on desc nulls last, r.title, r.id
     limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { rows, total: rows[0]?.total ?? 0, page: f.page };
}

export async function getReport(sql: Sql, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [report] = await sql`select r.*, o.name as publisher from agi.funding_report r left join agi.organization o on o.id = r.publisher_id where r.id = ${id}`;
  if (!report) return null;
  const [statistics, editions, evidence] = await Promise.all([
    sql`select * from agi.report_statistic where report_id = ${id} order by metric`,
    // Full edition chain (older and newer), oldest first.
    sql`with recursive back as (select id, supersedes_id, title, report_status, created_at from agi.funding_report where id = ${id}
                                union select r.id, r.supersedes_id, r.title, r.report_status, r.created_at from agi.funding_report r join back b on r.id = b.supersedes_id),
                     fwd as (select id, supersedes_id, title, report_status, created_at from agi.funding_report where id = ${id}
                                union select r.id, r.supersedes_id, r.title, r.report_status, r.created_at from agi.funding_report r join fwd f on r.supersedes_id = f.id)
        select * from back union select * from fwd order by created_at`,
    sql`select e.id, e.excerpt, e.verification, s.id as source_id, s.title, s.url from agi.evidence e join agi.knowledge_source s on s.id = e.source_id where e.report_id = ${id} and e.archived_at is null order by e.created_at`,
  ]);
  return { report, statistics, editions, evidence };
}
