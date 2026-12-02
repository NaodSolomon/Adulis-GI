// Opportunity library data layer (AGI-L1-002). Founder authorization happens in the calling Server Action;
// every function here runs inside withFounder() and enforces integrity via the database schema.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import {
  emptyToNull,
  assertUpdated, NotFoundError, optionalCountry, optionalCurrency, optionalDate, optionalMoney, optionalPercent, optionalText,
  optionalUrl, parseOrThrow, requiredText, timezone, tristate, uuid, ValidationError, version, withFounder, type Tx,
} from "./common";

export const CATEGORY_CODES = Array.from({ length: 20 }, (_, i) => `CAT-${String(i + 1).padStart(2, "0")}`);
const category = z.enum(CATEGORY_CODES as [string, ...string[]]);

export const STATUSES = ["upcoming", "open", "closed", "rolling", "cancelled", "unknown"] as const;
export const VERIFICATIONS = ["unverified", "partially_verified", "verified", "disputed"] as const;
export const PRIORITIES = ["high", "medium", "low", "none"] as const;
export const ELIGIBILITY = ["eligible", "conditionally_eligible", "ineligible", "future_eligible", "unknown"] as const;
export const ATTENDANCE = ["remote", "in_person", "hybrid", "unknown"] as const;
export const RELOCATION = ["required", "optional", "not_required", "unknown"] as const;
export const RECURRENCE = ["one_time", "recurring", "rolling", "unknown"] as const;
export const BENEFIT_KINDS = ["grant", "equity_investment", "loan", "prize", "in_kind", "services", "technology_credits", "other"] as const;
export const AMOUNT_KINDS = ["exact", "range", "up_to", "pool", "unknown"] as const;
export const MECHANISMS = ["none", "equity", "safe", "convertible_note", "loan", "revenue_share", "grant", "other", "unknown"] as const;
export const REQUIREMENT_DIMENSIONS = ["stage", "geography", "sector", "founder", "legal", "revenue", "team", "product", "other"] as const;
export const EVENT_KINDS = ["opening", "deadline", "internal_deadline", "interview", "pitch", "result", "program_start", "program_end", "other"] as const;

// ---------------- Quick capture ----------------
export const quickCaptureSchema = z
  .object({
    title: requiredText(300),
    sourceUrl: optionalUrl,
    sourceText: optionalText(20000),
    categoryCode: z.preprocess(emptyToNull, category.nullable()),
    deadline: optionalDate,
  })
  .refine((v) => v.sourceUrl || v.sourceText, { message: "Add a source link or paste the source text.", path: ["sourceUrl"] });

/** Minimal capture: title + source; category and deadline optional. Creates master, first cycle, source, evidence. */
export async function quickCapture(sql: Sql, actor: string, input: unknown): Promise<{ cycleId: string }> {
  const v = parseOrThrow(quickCaptureSchema, input);
  return withFounder(sql, actor, async (tx) => {
    const [m] = await tx<{ id: string }[]>`insert into agi.opportunity_master (name, created_by) values (${v.title}, ${actor}) returning id`;
    const [c] = await tx<{ id: string }[]>`
      insert into agi.program_cycle (master_id, cycle_label, needs_research, created_by) values (${m!.id}, 'Current cycle', true, ${actor}) returning id`;
    const cycleId = c!.id;
    if (v.categoryCode) await tx`insert into agi.cycle_category (cycle_id, category_code, is_primary) values (${cycleId}, ${v.categoryCode}, true)`;
    if (v.deadline) {
      await tx`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_date, created_by)
               values (${cycleId}, 'deadline', 'Application deadline', 'date', ${v.deadline}, ${actor})`;
    }
    await attachSourceTx(tx, actor, cycleId, { url: v.sourceUrl, text: v.sourceText, title: v.sourceUrl ? v.title : `Notes: ${v.title}` });
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "opportunity.captured", targetType: "program_cycle", targetId: cycleId, outcome: "success" });
    return { cycleId };
  });
}

async function attachSourceTx(tx: Tx, actor: string, cycleId: string, s: { url: string | null; text: string | null; title: string; excerpt?: string | null }) {
  const [src] = await tx<{ id: string }[]>`
    insert into agi.knowledge_source (kind, title, url, created_by) values (${s.url ? "url" : "text"}, ${s.title.slice(0, 300)}, ${s.url}, ${actor}) returning id`;
  const [rev] = await tx<{ id: string }[]>`
    insert into agi.source_revision (source_id, revision, content_text, created_by) values (${src!.id}, 1, ${s.text}, ${actor}) returning id`;
  await tx`insert into agi.evidence (source_id, source_revision_id, excerpt, cycle_id, created_by) values (${src!.id}, ${rev!.id}, ${s.excerpt ?? null}, ${cycleId}, ${actor})`;
}

// ---------------- Full creation ----------------
export const opportunitySchema = z.object({
  name: requiredText(300),
  organizerName: optionalText(300),
  officialUrl: optionalUrl,
  description: optionalText(10000),
  recurrence: z.enum(RECURRENCE).default("unknown"),
  cycleLabel: requiredText(120),
  status: z.enum(STATUSES).default("unknown"),
  verification: z.enum(VERIFICATIONS).default("unverified"),
  priority: z.enum(PRIORITIES).default("none"),
  eligibility: z.enum(ELIGIBILITY).default("unknown"),
  attendance: z.enum(ATTENDANCE).default("unknown"),
  relocation: z.enum(RELOCATION).default("unknown"),
  applicationUrl: optionalUrl,
  summary: optionalText(10000),
  eligibilityNotes: optionalText(10000),
  participationRequirements: optionalText(10000),
  categories: z.array(category).max(20).default([]),
  primaryCategory: z.preprocess(emptyToNull, category.nullable()),
  sourceUrl: optionalUrl,
});

async function upsertOrganizerTx(tx: Tx, actor: string, name: string | null): Promise<string | null> {
  if (!name) return null;
  const [existing] = await tx<{ id: string }[]>`
    select id from agi.organization where normalized_name = lower(regexp_replace(btrim(${name}), '\\s+', ' ', 'g')) and archived_at is null limit 1`;
  if (existing) return existing.id;
  const [created] = await tx<{ id: string }[]>`insert into agi.organization (name, created_by) values (${name}, ${actor}) returning id`;
  return created!.id;
}

async function setCategoriesTx(tx: Tx, cycleId: string, codes: string[], primary: string | null) {
  const unique = [...new Set(codes)];
  if (primary && !unique.includes(primary)) unique.push(primary);
  await tx`delete from agi.cycle_category where cycle_id = ${cycleId}`;
  for (const code of unique) {
    await tx`insert into agi.cycle_category (cycle_id, category_code, is_primary) values (${cycleId}, ${code}, ${code === primary})`;
  }
}

export async function createOpportunity(sql: Sql, actor: string, input: unknown): Promise<{ cycleId: string }> {
  const v = parseOrThrow(opportunitySchema, input);
  return withFounder(sql, actor, async (tx) => {
    const organizerId = await upsertOrganizerTx(tx, actor, v.organizerName);
    const [m] = await tx<{ id: string }[]>`
      insert into agi.opportunity_master (organizer_id, name, official_url, description, recurrence, created_by)
      values (${organizerId}, ${v.name}, ${v.officialUrl}, ${v.description}, ${v.recurrence}, ${actor}) returning id`;
    const [c] = await tx<{ id: string }[]>`
      insert into agi.program_cycle (master_id, cycle_label, status, verification, priority, eligibility, attendance, relocation,
        application_url, summary, eligibility_notes, participation_requirements, needs_research, created_by)
      values (${m!.id}, ${v.cycleLabel}, ${v.status}, ${v.verification}, ${v.priority}, ${v.eligibility}, ${v.attendance}, ${v.relocation},
        ${v.applicationUrl}, ${v.summary}, ${v.eligibilityNotes}, ${v.participationRequirements}, ${v.verification !== "verified"}, ${actor})
      returning id`;
    await setCategoriesTx(tx, c!.id, v.categories, v.primaryCategory);
    if (v.sourceUrl) await attachSourceTx(tx, actor, c!.id, { url: v.sourceUrl, text: null, title: v.name });
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "opportunity.created", targetType: "program_cycle", targetId: c!.id, outcome: "success" });
    return { cycleId: c!.id };
  });
}

// ---------------- Editing (optimistic concurrency) ----------------
export const editSchema = opportunitySchema.omit({ sourceUrl: true }).extend({
  cycleId: uuid,
  cycleVersion: version,
  masterVersion: version,
  needsResearch: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});

export async function updateOpportunity(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(editSchema, input);
  await withFounder(sql, actor, async (tx) => {
    const [cur] = await tx<{ master_id: string }[]>`select master_id from agi.program_cycle where id = ${v.cycleId}`;
    if (!cur) throw new NotFoundError();
    const organizerId = await upsertOrganizerTx(tx, actor, v.organizerName);
    await assertUpdated(await tx`
      update agi.opportunity_master set organizer_id = ${organizerId}, name = ${v.name}, official_url = ${v.officialUrl},
        description = ${v.description}, recurrence = ${v.recurrence}, updated_by = ${actor}
      where id = ${cur.master_id} and version = ${v.masterVersion}`);
    try {
      await assertUpdated(await tx`
        update agi.program_cycle set cycle_label = ${v.cycleLabel}, status = ${v.status}, verification = ${v.verification},
          priority = ${v.priority}, eligibility = ${v.eligibility}, attendance = ${v.attendance}, relocation = ${v.relocation},
          application_url = ${v.applicationUrl}, summary = ${v.summary}, eligibility_notes = ${v.eligibilityNotes},
          participation_requirements = ${v.participationRequirements}, needs_research = ${v.needsResearch}, updated_by = ${actor}
        where id = ${v.cycleId} and version = ${v.cycleVersion}`);
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ValidationError({ cycleLabel: "Another cycle of this programme already uses this label." });
      throw e;
    }
    await setCategoriesTx(tx, v.cycleId, v.categories, v.primaryCategory);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "opportunity.updated", targetType: "program_cycle", targetId: v.cycleId, outcome: "success" });
  });
}

/** A newly discovered application period becomes a NEW cycle of the same master; earlier cycles stay intact. */
export async function addCycle(sql: Sql, actor: string, input: unknown): Promise<{ cycleId: string }> {
  const v = parseOrThrow(z.object({ masterId: uuid, cycleLabel: requiredText(120), status: z.enum(STATUSES).default("unknown") }), input);
  return withFounder(sql, actor, async (tx) => {
    try {
      const [c] = await tx<{ id: string }[]>`
        insert into agi.program_cycle (master_id, cycle_label, status, created_by) values (${v.masterId}, ${v.cycleLabel}, ${v.status}, ${actor}) returning id`;
      await recordAudit(tx, { actorType: "account", actorId: actor, action: "opportunity.cycle_added", targetType: "program_cycle", targetId: c!.id, outcome: "success" });
      return { cycleId: c!.id };
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ValidationError({ cycleLabel: "This programme already has a cycle with this label." });
      throw e;
    }
  });
}

export async function setArchived(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ cycleId: uuid, cycleVersion: version, archived: z.boolean() }), input);
  await withFounder(sql, actor, async (tx) => {
    await assertUpdated(
      v.archived
        ? await tx`update agi.program_cycle set archived_at = now(), archived_by = ${actor}, updated_by = ${actor} where id = ${v.cycleId} and version = ${v.cycleVersion} and archived_at is null`
        : await tx`update agi.program_cycle set archived_at = null, archived_by = null, updated_by = ${actor} where id = ${v.cycleId} and version = ${v.cycleVersion} and archived_at is not null`,
    );
    await recordAudit(tx, { actorType: "account", actorId: actor, action: v.archived ? "opportunity.archived" : "opportunity.restored", targetType: "program_cycle", targetId: v.cycleId, outcome: "success" });
  });
}

// ---------------- Child records ----------------
export const benefitSchema = z.object({
  cycleId: uuid,
  kind: z.enum(BENEFIT_KINDS),
  amountKind: z.enum(AMOUNT_KINDS).default("unknown"),
  amountMin: optionalMoney,
  amountMax: optionalMoney,
  currency: optionalCurrency,
  description: optionalText(2000),
}).superRefine((v, ctx) => {
  if ((v.amountMin || v.amountMax) && !v.currency) ctx.addIssue({ code: "custom", path: ["currency"], message: "A currency is required when an amount is given." });
  if (v.amountKind === "unknown" && (v.amountMin || v.amountMax)) ctx.addIssue({ code: "custom", path: ["amountKind"], message: "Choose how the amount is expressed." });
  if (v.amountMin && v.amountMax && Number(v.amountMin) > Number(v.amountMax)) ctx.addIssue({ code: "custom", path: ["amountMax"], message: "The maximum must be at least the minimum." });
});

export const termSchema = z.object({
  cycleId: uuid,
  mechanism: z.enum(MECHANISMS).default("unknown"),
  equityMinPct: optionalPercent,
  equityMaxPct: optionalPercent,
  interestPct: optionalPercent,
  currency: optionalCurrency,
  conditions: optionalText(5000),
}).superRefine((v, ctx) => {
  if (v.equityMinPct && v.equityMaxPct && Number(v.equityMinPct) > Number(v.equityMaxPct)) ctx.addIssue({ code: "custom", path: ["equityMaxPct"], message: "The maximum must be at least the minimum." });
});

export const eligibilitySchema = z.object({
  cycleId: uuid,
  dimension: z.enum(REQUIREMENT_DIMENSIONS).default("other"),
  description: requiredText(2000),
  mandatory: tristate,
});

export const geographySchema = z.object({
  cycleId: uuid,
  dimension: z.enum(["applicant", "incorporation", "residence", "operating", "program_location"]),
  countryCode: optionalCountry,
  region: optionalText(120),
  include: z.preprocess((v) => v !== "exclude", z.boolean()),
}).refine((v) => !!v.countryCode !== !!v.region, { message: "Give either a country code or a region.", path: ["countryCode"] });

export const eventSchema = z.object({
  cycleId: uuid,
  kind: z.enum(EVENT_KINDS),
  title: requiredText(300),
  date: optionalDate,
  time: z.preprocess(emptyToNull, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM.").nullable()),
  timezone: z.preprocess(emptyToNull, timezone.nullable()),
  note: optionalText(2000),
}).superRefine((v, ctx) => {
  if (!v.date) ctx.addIssue({ code: "custom", path: ["date"], message: "Enter the date (leave the time empty if only the date is known)." });
  if (v.time && !v.timezone) ctx.addIssue({ code: "custom", path: ["timezone"], message: "An exact time needs the organiser's timezone." });
});

export const sourceSchema = z.object({
  cycleId: uuid,
  url: optionalUrl,
  text: optionalText(20000),
  title: requiredText(300),
  excerpt: optionalText(2000),
}).refine((v) => v.url || v.text, { message: "Add a link or paste the source text.", path: ["url"] });

/** Converts a local wall-clock time in an IANA zone to an absolute instant (no invented times: only when given). */
export function zonedToInstant(date: string, time: string, tz: string): Date {
  const [y, mo, d] = date.split("-").map(Number) as [number, number, number];
  const [h, mi] = time.split(":").map(Number) as [number, number];
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offset = (at: number) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - at;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}

export async function addChild(sql: Sql, actor: string, kind: "benefit" | "term" | "eligibility" | "geography" | "event" | "source", input: unknown): Promise<void> {
  await withFounder(sql, actor, async (tx) => {
    switch (kind) {
      case "benefit": {
        const v = parseOrThrow(benefitSchema, input);
        await tx`insert into agi.benefit (cycle_id, kind, amount_kind, amount_min, amount_max, currency, description)
                 values (${v.cycleId}, ${v.kind}, ${v.amountKind}, ${v.amountMin}, ${v.amountMax}, ${v.currency}, ${v.description})`;
        break;
      }
      case "term": {
        const v = parseOrThrow(termSchema, input);
        await tx`insert into agi.financial_term (cycle_id, mechanism, equity_min_pct, equity_max_pct, interest_pct, currency, conditions)
                 values (${v.cycleId}, ${v.mechanism}, ${v.equityMinPct}, ${v.equityMaxPct}, ${v.interestPct}, ${v.currency}, ${v.conditions})`;
        break;
      }
      case "eligibility": {
        const v = parseOrThrow(eligibilitySchema, input);
        await tx`insert into agi.eligibility_item (cycle_id, dimension, description, mandatory) values (${v.cycleId}, ${v.dimension}, ${v.description}, ${v.mandatory})`;
        break;
      }
      case "geography": {
        const v = parseOrThrow(geographySchema, input);
        await tx`insert into agi.cycle_geography (cycle_id, dimension, country_code, region, include) values (${v.cycleId}, ${v.dimension}, ${v.countryCode}, ${v.region}, ${v.include})`;
        break;
      }
      case "event": {
        const v = parseOrThrow(eventSchema, input);
        const official = v.kind !== "internal_deadline";
        if (v.time && v.timezone) {
          await tx`insert into agi.calendar_event (cycle_id, kind, title, date_precision, starts_at, source_timezone, is_official, note, created_by)
                   values (${v.cycleId}, ${v.kind}, ${v.title}, 'exact', ${zonedToInstant(v.date!, v.time, v.timezone)}, ${v.timezone}, ${official}, ${v.note}, ${actor})`;
        } else {
          await tx`insert into agi.calendar_event (cycle_id, kind, title, date_precision, event_date, source_timezone, is_official, note, created_by)
                   values (${v.cycleId}, ${v.kind}, ${v.title}, 'date', ${v.date}, ${v.timezone}, ${official}, ${v.note}, ${actor})`;
        }
        break;
      }
      case "source": {
        const v = parseOrThrow(sourceSchema, input);
        await attachSourceTx(tx, actor, v.cycleId, { url: v.url, text: v.text, title: v.title, excerpt: v.excerpt });
        break;
      }
    }
    const cycleId = (input as { cycleId?: string }).cycleId ?? null;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `opportunity.${kind}_added`, targetType: "program_cycle", targetId: cycleId, outcome: "success" });
  });
}

const CHILD_TABLES = { benefit: "benefit", term: "financial_term", eligibility: "eligibility_item", geography: "cycle_geography" } as const;

export async function removeChild(sql: Sql, actor: string, kind: keyof typeof CHILD_TABLES, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ cycleId: uuid, id: uuid }), input);
  await withFounder(sql, actor, async (tx) => {
    const r = await tx.unsafe(`delete from agi.${CHILD_TABLES[kind]} where id = $1 and cycle_id = $2`, [v.id, v.cycleId]);
    if (r.count !== 1) throw new NotFoundError();
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `opportunity.${kind}_removed`, targetType: "program_cycle", targetId: v.cycleId, outcome: "success" });
  });
}

// ---------------- Reads ----------------
const nullable = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" || v === undefined || v === null ? null : v), schema.nullable()).default(null);

/** Stages a programme can target. "unknown" and "not_applicable" are not targets, so they aren't filterable. */
export const STAGE_TARGETS = ["idea", "pre_seed", "seed", "series_a", "series_b", "series_c_plus", "growth"] as const;
export { APPLICATION_STATUSES } from "@/lib/application-rules";
import { APPLICATION_STATUSES } from "@/lib/application-rules";
export const EQUITY_FILTERS = ["takes_equity", "no_equity", "unknown"] as const;
export const DEADLINE_FILTERS = ["7", "30", "90", "none"] as const;

export const listSchema = z.object({
  q: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 200) : ""), z.string()).default(""),
  category: nullable(category),
  status: nullable(z.enum(STATUSES)),
  country: nullable(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a two-letter country code.")),
  stage: nullable(z.enum(STAGE_TARGETS)),
  fundingType: nullable(z.enum(BENEFIT_KINDS)),
  minAmount: nullable(z.coerce.number().positive().max(1e15)),
  currency: nullable(z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code.")),
  equity: nullable(z.enum(EQUITY_FILTERS)),
  maxEquity: nullable(z.coerce.number().min(0).max(100)),
  deadline: nullable(z.enum(DEADLINE_FILTERS)),
  eligibility: nullable(z.enum(ELIGIBILITY)),
  verification: nullable(z.enum(VERIFICATIONS)),
  priority: nullable(z.enum(PRIORITIES)),
  attendance: nullable(z.enum(ATTENDANCE)),
  application: nullable(z.enum([...APPLICATION_STATUSES, "none"])),
  watch: z.preprocess((v) => v === "1" || v === "true", z.boolean()).default(false),
  archived: z.preprocess((v) => v === "1" || v === "true", z.boolean()).default(false),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
}).superRefine((v, ctx) => {
  if (v.minAmount !== null && !v.currency) ctx.addIssue({ code: "custom", path: ["currency"], message: "Choose the currency for the minimum amount." });
});
export type ListFilters = z.infer<typeof listSchema>;

export interface OpportunityRow {
  cycle_id: string;
  master_name: string;
  cycle_label: string;
  organizer: string | null;
  status: string;
  verification: string;
  priority: string;
  eligibility: string;
  attendance: string;
  needs_research: boolean;
  categories: string[];
  next_deadline: string | null;
  archived: boolean;
  watched: boolean;
}

export const PAGE_SIZE = 25;

// A deadline counts as dated only when the day is known (exact or date precision); month/year-only deadlines never
// match a "within N days" window. Exact instants and "today" use the Addis Ababa civil date (CAL-02).
const DEADLINE_DAY = "coalesce(e.event_date, (e.starts_at at time zone 'Africa/Addis_Ababa')::date)";
const TODAY = "(now() at time zone 'Africa/Addis_Ababa')::date";

/**
 * Filtered, paginated opportunity cycles. The count uses the same WHERE clause as the rows. With an actor, the query
 * runs as that founder so the personal watchlist (FORCE RLS) can be read and filtered.
 */
export async function listOpportunities(sql: Sql, input: unknown, actor?: string): Promise<{ rows: OpportunityRow[]; total: number; page: number; filters: ListFilters }> {
  const f = parseOrThrow(listSchema, input);
  if (f.watch && !actor) throw new ValidationError({ watch: "Sign in to see your watchlist." });
  const pattern = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const run = async (q: Tx | Sql) => {
    const day = q.unsafe(DEADLINE_DAY);
    const today = q.unsafe(TODAY);
    const takesEquity = q`exists (select 1 from agi.financial_term t where t.cycle_id = c.id
        and (t.mechanism in ('equity', 'safe', 'convertible_note') or coalesce(t.equity_max_pct, t.equity_min_pct, 0) > 0))`;
    const noEquity = q`(exists (select 1 from agi.financial_term t where t.cycle_id = c.id and t.mechanism in ('none', 'grant'))
        and not exists (select 1 from agi.financial_term t where t.cycle_id = c.id
          and (t.mechanism in ('equity', 'safe', 'convertible_note') or coalesce(t.equity_max_pct, t.equity_min_pct, 0) > 0)))`;
    const upcoming = q`exists (select 1 from agi.calendar_event e where e.cycle_id = c.id and e.kind = 'deadline' and e.archived_at is null and ${day} >= ${today})`;
    return q<(OpportunityRow & { total: number })[]>`
      select c.id as cycle_id, m.name as master_name, c.cycle_label, o.name as organizer, c.status, c.verification, c.priority, c.eligibility,
             c.attendance, c.needs_research, (c.archived_at is not null) as archived,
             ${actor ? q`exists (select 1 from agi.watchlist_entry w where w.cycle_id = c.id)` : q`false`} as watched,
             coalesce((select array_agg(cc.category_code order by cc.is_primary desc, cc.category_code) from agi.cycle_category cc where cc.cycle_id = c.id), '{}') as categories,
             (select min(${day})::text from agi.calendar_event e
               where e.cycle_id = c.id and e.kind = 'deadline' and e.archived_at is null and ${day} >= ${today}) as next_deadline,
             count(*) over ()::int as total
        from agi.program_cycle c
        join agi.opportunity_master m on m.id = c.master_id
        left join agi.organization o on o.id = m.organizer_id
       where (${f.archived} or c.archived_at is null) and (not ${f.archived} or c.archived_at is not null)
         ${f.q ? q`and (m.name ilike ${pattern} or c.cycle_label ilike ${pattern} or o.name ilike ${pattern})` : q``}
         ${f.category ? q`and exists (select 1 from agi.cycle_category cc where cc.cycle_id = c.id and cc.category_code = ${f.category})` : q``}
         ${f.status ? q`and c.status = ${f.status}::agi.cycle_status` : q``}
         ${f.country ? q`and exists (select 1 from agi.cycle_geography g where g.cycle_id = c.id and g.include and g.country_code = ${f.country})` : q``}
         ${f.stage ? q`and ${f.stage}::agi.funding_stage = any(c.eligible_stages)` : q``}
         ${f.fundingType ? q`and exists (select 1 from agi.benefit b where b.cycle_id = c.id and b.kind = ${f.fundingType}::agi.benefit_kind)` : q``}
         ${f.minAmount !== null ? q`and exists (select 1 from agi.benefit b where b.cycle_id = c.id and b.currency = ${f.currency} and coalesce(b.amount_max, b.amount_min) >= ${f.minAmount})` : q``}
         ${f.equity === "takes_equity" ? q`and ${takesEquity}` : f.equity === "no_equity" ? q`and ${noEquity}` : f.equity === "unknown" ? q`and not ${takesEquity} and not ${noEquity}` : q``}
         ${f.maxEquity !== null ? q`and (${noEquity} or (exists (select 1 from agi.financial_term t where t.cycle_id = c.id and t.equity_max_pct is not null)
              and not exists (select 1 from agi.financial_term t where t.cycle_id = c.id and coalesce(t.equity_max_pct, t.equity_min_pct, 101) > ${f.maxEquity})))` : q``}
         ${f.deadline === "none" ? q`and not ${upcoming}`
           : f.deadline ? q`and exists (select 1 from agi.calendar_event e where e.cycle_id = c.id and e.kind = 'deadline' and e.archived_at is null
                and ${day} between ${today} and ${today} + ${Number(f.deadline)}::int)` : q``}
         ${f.eligibility ? q`and c.eligibility = ${f.eligibility}::agi.eligibility_state` : q``}
         ${f.verification ? q`and c.verification = ${f.verification}::agi.verification_state` : q``}
         ${f.priority ? q`and c.priority = ${f.priority}::agi.priority` : q``}
         ${f.attendance ? q`and c.attendance = ${f.attendance}::agi.attendance` : q``}
         ${f.application === "none" ? q`and not exists (select 1 from agi.application a where a.cycle_id = c.id and a.archived_at is null)`
           : f.application ? q`and exists (select 1 from agi.application a where a.cycle_id = c.id and a.archived_at is null and a.status = ${f.application}::agi.application_status)` : q``}
         ${f.watch ? q`and exists (select 1 from agi.watchlist_entry w where w.cycle_id = c.id)` : q``}
       order by c.updated_at desc, c.id
       limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  };
  const rows = actor ? await withFounder(sql, actor, run) : await run(sql);
  const total = rows[0]?.total ?? 0;
  return { rows: rows.map((r) => { const { total: _ignored, ...rest } = r; void _ignored; return rest; }), total, page: f.page, filters: f };
}

/** Personal watchlist (bookmarks): one founder's entries are invisible to the others (FORCE RLS). */
export async function setWatched(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ cycleId: uuid, watched: z.preprocess((x) => x === true || x === "true" || x === "1", z.boolean()) }), input);
  await withFounder(sql, actor, async (tx) => {
    if (v.watched) {
      const [c] = await tx`select 1 from agi.program_cycle where id = ${v.cycleId}`;
      if (!c) throw new NotFoundError();
      await tx`insert into agi.watchlist_entry (account_id, cycle_id) values (${actor}, ${v.cycleId}) on conflict do nothing`;
    } else {
      await tx`delete from agi.watchlist_entry where account_id = ${actor} and cycle_id = ${v.cycleId}`;
    }
  });
}

export async function isWatched(sql: Sql, actor: string, cycleId: string): Promise<boolean> {
  if (!uuid.safeParse(cycleId).success) return false;
  return withFounder(sql, actor, async (tx) => (await tx`select 1 from agi.watchlist_entry where cycle_id = ${cycleId}`).length > 0);
}

/** Manual assessment of one cycle: priority (Adulis relevance), eligibility, verification, targeted stages. No scores. */
export async function assessOpportunity(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({
    cycleId: uuid,
    version,
    priority: z.enum(PRIORITIES),
    eligibility: z.enum(ELIGIBILITY),
    verification: z.enum(VERIFICATIONS),
    eligibleStages: z.array(z.enum(STAGE_TARGETS)).max(STAGE_TARGETS.length).default([]).transform((a) => [...new Set(a)]),
    needsResearch: z.preprocess((x) => x === true || x === "on" || x === "true", z.boolean()),
  }), input);
  await withFounder(sql, actor, async (tx) => {
    await assertUpdated(await tx`
      update agi.program_cycle set priority = ${v.priority}, eligibility = ${v.eligibility}, verification = ${v.verification},
             eligible_stages = ${v.eligibleStages}::agi.funding_stage[], needs_research = ${v.needsResearch}, updated_by = ${actor}
       where id = ${v.cycleId} and version = ${v.version}`);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "opportunity.assessed", targetType: "program_cycle", targetId: v.cycleId, outcome: "success" });
  });
}

export async function getOpportunity(sql: Sql, cycleId: string) {
  if (!uuid.safeParse(cycleId).success) return null;
  const [cycle] = await sql`
    select c.*, m.name as master_name, m.official_url as master_url, m.description as master_description, m.recurrence,
           m.version as master_version, m.id as master_id, o.name as organizer
      from agi.program_cycle c join agi.opportunity_master m on m.id = c.master_id left join agi.organization o on o.id = m.organizer_id
     where c.id = ${cycleId}`;
  if (!cycle) return null;
  const [categories, geography, benefits, terms, eligibility, events, evidence, siblings] = await Promise.all([
    sql`select cc.category_code as code, cat.name, cc.is_primary from agi.cycle_category cc join agi.category cat on cat.code = cc.category_code where cc.cycle_id = ${cycleId} order by cc.is_primary desc, cat.sort_order`,
    sql`select * from agi.cycle_geography where cycle_id = ${cycleId} order by dimension`,
    sql`select * from agi.benefit where cycle_id = ${cycleId} order by kind`,
    sql`select * from agi.financial_term where cycle_id = ${cycleId}`,
    sql`select * from agi.eligibility_item where cycle_id = ${cycleId} order by dimension`,
    sql`select * from agi.calendar_event where cycle_id = ${cycleId} and archived_at is null order by coalesce(event_date, (starts_at at time zone 'UTC')::date) nulls last`,
    sql`select e.id, e.excerpt, e.verification, e.created_at, s.id as source_id, s.title, s.url, s.kind, r.content_text
          from agi.evidence e join agi.knowledge_source s on s.id = e.source_id left join agi.source_revision r on r.id = e.source_revision_id
         where e.cycle_id = ${cycleId} and e.archived_at is null order by e.created_at`,
    sql`select id, cycle_label, status, (archived_at is not null) as archived from agi.program_cycle where master_id = ${cycle.master_id} and id <> ${cycleId} order by created_at`,
  ]);
  return { cycle, categories, geography, benefits, terms, eligibility, events, evidence, siblings };
}

export async function listCategories(sql: Sql): Promise<{ code: string; name: string }[]> {
  return sql<{ code: string; name: string }[]>`select code, name from agi.category order by sort_order`;
}
