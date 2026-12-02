// Investor and organization directories (AGI-L1-003). Manual records only: no automated scoring or outreach.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import {
  assertUpdated, emptyToNull, NotFoundError, optionalCountry, optionalCurrency, optionalMoney, optionalText, optionalUrl, parseOrThrow,
  requiredText, uuid, ValidationError, version, withFounder, type Tx,
} from "./common";

export const ORG_TYPES = ["company", "investor_firm", "government", "ngo", "university", "development_institution", "accelerator_operator", "media", "other", "unknown"] as const;
export const INVESTOR_TYPES = ["venture_capital", "angel", "angel_network", "corporate_vc", "family_office", "impact_fund", "development_finance", "government_fund", "accelerator_fund", "other", "unknown"] as const;
export const PREFERENCE_DIMENSIONS = ["stage", "sector", "geography", "instrument"] as const;
export const PREFERENCES = ["preferred", "accepted", "excluded"] as const;
export const CONTACT_KINDS = ["email", "website", "pitch_form", "linkedin", "phone", "other"] as const;
export const RELEVANCE = ["high", "medium", "low", "not_relevant", "unknown"] as const;
export const PAGE_SIZE = 25;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const listInput = z.object({
  q: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 200) : ""), z.string()).default(""),
  type: z.preprocess(emptyToNull, z.string().max(40).nullable()).default(null),
  archived: z.preprocess((v) => v === "1" || v === "true", z.boolean()).default(false),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

// ---------------- Organizations ----------------
export const organizationSchema = z.object({
  name: requiredText(300),
  orgType: z.enum(ORG_TYPES).default("unknown"),
  website: optionalUrl,
  countryCode: optionalCountry,
  description: optionalText(10000),
});

export async function createOrganization(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const v = parseOrThrow(organizationSchema, input);
  return withFounder(sql, actor, async (tx) => {
    const [dup] = await tx`select 1 from agi.organization where normalized_name = lower(regexp_replace(btrim(${v.name}), '\\s+', ' ', 'g')) and archived_at is null`;
    if (dup) throw new ValidationError({ name: "An organization with this name already exists. Open it instead of creating a duplicate." });
    const [o] = await tx<{ id: string }[]>`
      insert into agi.organization (name, org_type, website, country_code, description, created_by)
      values (${v.name}, ${v.orgType}, ${v.website}, ${v.countryCode}, ${v.description}, ${actor}) returning id`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "organization.created", targetType: "organization", targetId: o!.id, outcome: "success" });
    return { id: o!.id };
  });
}

export async function updateOrganization(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(organizationSchema.extend({ id: uuid, version }), input);
  await withFounder(sql, actor, async (tx) => {
    await assertUpdated(await tx`
      update agi.organization set name = ${v.name}, org_type = ${v.orgType}, website = ${v.website}, country_code = ${v.countryCode},
        description = ${v.description}, updated_by = ${actor}
      where id = ${v.id} and version = ${v.version}`);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "organization.updated", targetType: "organization", targetId: v.id, outcome: "success" });
  });
}

export async function listOrganizations(sql: Sql, input: unknown) {
  const f = parseOrThrow(listInput, input);
  const rows = await sql<{ id: string; name: string; org_type: string; country_code: string | null; investors: number; opportunities: number; total: number }[]>`
    select o.id, o.name, o.org_type, o.country_code,
           (select count(*)::int from agi.investor i where i.organization_id = o.id and i.archived_at is null) as investors,
           (select count(*)::int from agi.opportunity_master m where m.organizer_id = o.id and m.archived_at is null) as opportunities,
           count(*) over ()::int as total
      from agi.organization o
     where (${f.archived} and o.archived_at is not null or not ${f.archived} and o.archived_at is null)
       and (${f.q} = '' or o.name ilike ${like(f.q)} or o.description ilike ${like(f.q)})
       and (${f.type}::text is null or o.org_type::text = ${f.type})
     order by o.normalized_name, o.id
     limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { rows, total: rows[0]?.total ?? 0, page: f.page };
}

export async function getOrganization(sql: Sql, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [org] = await sql`select * from agi.organization where id = ${id}`;
  if (!org) return null;
  const [investors, opportunities, evidence] = await Promise.all([
    sql`select id, name, investor_type from agi.investor where organization_id = ${id} and archived_at is null order by normalized_name`,
    sql`select c.id as cycle_id, m.name, c.cycle_label from agi.opportunity_master m join agi.program_cycle c on c.master_id = m.id where m.organizer_id = ${id} and c.archived_at is null order by m.normalized_name, c.cycle_label`,
    evidenceFor(sql, "organization_id", id),
  ]);
  return { org, investors, opportunities, evidence };
}

// ---------------- Investors ----------------
export const investorSchema = z.object({
  name: requiredText(300),
  investorType: z.enum(INVESTOR_TYPES).default("unknown"),
  organizationName: optionalText(300),
  thesis: optionalText(10000),
  website: optionalUrl,
  checkMin: optionalMoney,
  checkMax: optionalMoney,
  currency: optionalCurrency,
}).superRefine((v, ctx) => {
  if ((v.checkMin || v.checkMax) && !v.currency) ctx.addIssue({ code: "custom", path: ["currency"], message: "A currency is required with a cheque size." });
  if (v.checkMin && v.checkMax && Number(v.checkMin) > Number(v.checkMax)) ctx.addIssue({ code: "custom", path: ["checkMax"], message: "The maximum must be at least the minimum." });
});

/** Links to an existing organization by name, or creates one (distinct identity from the investor). */
async function linkOrganizationTx(tx: Tx, actor: string, name: string | null): Promise<string | null> {
  if (!name) return null;
  const [existing] = await tx<{ id: string }[]>`
    select id from agi.organization where normalized_name = lower(regexp_replace(btrim(${name}), '\\s+', ' ', 'g')) and archived_at is null limit 1`;
  if (existing) return existing.id;
  const [o] = await tx<{ id: string }[]>`insert into agi.organization (name, org_type, created_by) values (${name}, 'investor_firm', ${actor}) returning id`;
  return o!.id;
}

export async function createInvestor(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const v = parseOrThrow(investorSchema, input);
  return withFounder(sql, actor, async (tx) => {
    const orgId = await linkOrganizationTx(tx, actor, v.organizationName);
    const [i] = await tx<{ id: string }[]>`
      insert into agi.investor (name, investor_type, organization_id, thesis, website, check_min, check_max, currency, created_by)
      values (${v.name}, ${v.investorType}, ${orgId}, ${v.thesis}, ${v.website}, ${v.checkMin}, ${v.checkMax}, ${v.currency}, ${actor}) returning id`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "investor.created", targetType: "investor", targetId: i!.id, outcome: "success" });
    return { id: i!.id };
  });
}

export async function updateInvestor(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(investorSchema.and(z.object({ id: uuid, version })), input);
  await withFounder(sql, actor, async (tx) => {
    const orgId = await linkOrganizationTx(tx, actor, v.organizationName);
    await assertUpdated(await tx`
      update agi.investor set name = ${v.name}, investor_type = ${v.investorType}, organization_id = ${orgId}, thesis = ${v.thesis},
        website = ${v.website}, check_min = ${v.checkMin}, check_max = ${v.checkMax}, currency = ${v.currency}, updated_by = ${actor}
      where id = ${v.id} and version = ${v.version}`);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "investor.updated", targetType: "investor", targetId: v.id, outcome: "success" });
  });
}

const prefSchema = z.object({ investorId: uuid, dimension: z.enum(PREFERENCE_DIMENSIONS), code: requiredText(80), preference: z.enum(PREFERENCES).default("preferred") });
const contactSchema = z.object({ investorId: uuid, kind: z.enum(CONTACT_KINDS), value: requiredText(500), official: z.preprocess((v) => v === "on" || v === true || v === "true", z.boolean()) });
const assessmentSchema = z.object({ investorId: uuid, relevance: z.enum(RELEVANCE), rationale: optionalText(5000) });

export async function addInvestorDetail(sql: Sql, actor: string, kind: "preference" | "contact" | "assessment", input: unknown): Promise<void> {
  await withFounder(sql, actor, async (tx) => {
    let investorId: string;
    if (kind === "preference") {
      const v = parseOrThrow(prefSchema, input);
      investorId = v.investorId;
      // Replace within the transaction (set-membership table: the runtime role has INSERT/DELETE, not UPDATE).
      await tx`delete from agi.investor_preference where investor_id = ${v.investorId} and dimension = ${v.dimension} and code = ${v.code}`;
      await tx`insert into agi.investor_preference (investor_id, dimension, code, preference) values (${v.investorId}, ${v.dimension}, ${v.code}, ${v.preference})`;
    } else if (kind === "contact") {
      const v = parseOrThrow(contactSchema, input);
      investorId = v.investorId;
      if (v.kind === "email" && !z.email().safeParse(v.value).success) throw new ValidationError({ value: "Enter a valid public email address." });
      if ((v.kind === "website" || v.kind === "pitch_form" || v.kind === "linkedin") && !/^https?:\/\//i.test(v.value)) throw new ValidationError({ value: "Enter a full web address starting with https://." });
      await tx`insert into agi.investor_contact (investor_id, kind, value, is_official_channel) values (${v.investorId}, ${v.kind}, ${v.value}, ${v.official})`;
    } else {
      const v = parseOrThrow(assessmentSchema, input);
      investorId = v.investorId;
      await tx`insert into agi.investor_assessment (investor_id, assessed_by, relevance, rationale) values (${v.investorId}, ${actor}, ${v.relevance}, ${v.rationale})`;
    }
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `investor.${kind}_added`, targetType: "investor", targetId: investorId, outcome: "success" });
  });
}

export async function removeInvestorDetail(sql: Sql, actor: string, kind: "preference" | "contact", input: unknown): Promise<void> {
  await withFounder(sql, actor, async (tx) => {
    let r: { count: number };
    let investorId: string;
    if (kind === "preference") {
      const v = parseOrThrow(z.object({ investorId: uuid, dimension: z.enum(PREFERENCE_DIMENSIONS), code: requiredText(80) }), input);
      investorId = v.investorId;
      r = await tx`delete from agi.investor_preference where investor_id = ${v.investorId} and dimension = ${v.dimension} and code = ${v.code}`;
    } else {
      const v = parseOrThrow(z.object({ investorId: uuid, id: uuid }), input);
      investorId = v.investorId;
      r = await tx`delete from agi.investor_contact where id = ${v.id} and investor_id = ${v.investorId}`;
    }
    if (r.count !== 1) throw new NotFoundError();
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `investor.${kind}_removed`, targetType: "investor", targetId: investorId, outcome: "success" });
  });
}

export async function listInvestors(sql: Sql, input: unknown) {
  const f = parseOrThrow(listInput, input);
  const rows = await sql<{ id: string; name: string; investor_type: string; organization: string | null; check_min: string | null; check_max: string | null; currency: string | null; relevance: string | null; total: number }[]>`
    select i.id, i.name, i.investor_type, o.name as organization, i.check_min, i.check_max, i.currency,
           (select a.relevance from agi.investor_assessment a where a.investor_id = i.id order by a.assessed_at desc limit 1) as relevance,
           count(*) over ()::int as total
      from agi.investor i left join agi.organization o on o.id = i.organization_id
     where (${f.archived} and i.archived_at is not null or not ${f.archived} and i.archived_at is null)
       and (${f.q} = '' or i.name ilike ${like(f.q)} or i.thesis ilike ${like(f.q)} or o.name ilike ${like(f.q)})
       and (${f.type}::text is null or i.investor_type::text = ${f.type})
     order by i.normalized_name, i.id
     limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { rows, total: rows[0]?.total ?? 0, page: f.page };
}

export async function getInvestor(sql: Sql, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [investor] = await sql`select i.*, o.name as organization from agi.investor i left join agi.organization o on o.id = i.organization_id where i.id = ${id}`;
  if (!investor) return null;
  const [preferences, contacts, assessments, portfolio, evidence] = await Promise.all([
    sql`select * from agi.investor_preference where investor_id = ${id} order by dimension, code`,
    sql`select * from agi.investor_contact where investor_id = ${id} order by kind`,
    sql`select a.*, acc.email as assessed_by_email from agi.investor_assessment a join agi.account acc on acc.id = a.assessed_by where a.investor_id = ${id} order by a.assessed_at desc`,
    sql`select t.id, s.id as startup_id, s.name as startup, t.kind, t.stage, t.amount, t.currency, t.announced_on, p.role
          from agi.transaction_participant p join agi.funding_transaction t on t.id = p.transaction_id join agi.startup s on s.id = t.startup_id
         where p.investor_id = ${id} and t.archived_at is null order by t.announced_on desc nulls last`,
    evidenceFor(sql, "investor_id", id),
  ]);
  return { investor, preferences, contacts, assessments, portfolio, evidence };
}

// ---------------- Shared: archive and evidence ----------------
const ARCHIVABLE = { organization: "organization", investor: "investor", startup: "startup", report: "funding_report", source: "knowledge_source" } as const;
export type Archivable = keyof typeof ARCHIVABLE;

export async function setRecordArchived(sql: Sql, actor: string, entity: Archivable, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, archived: z.boolean() }), input);
  const table = ARCHIVABLE[entity];
  await withFounder(sql, actor, async (tx) => {
    await assertUpdated(
      v.archived
        ? await tx.unsafe(`update agi.${table} set archived_at = now(), archived_by = $1, updated_by = $1 where id = $2 and version = $3 and archived_at is null`, [actor, v.id, v.version])
        : await tx.unsafe(`update agi.${table} set archived_at = null, archived_by = null, updated_by = $1 where id = $2 and version = $3 and archived_at is not null`, [actor, v.id, v.version]),
    );
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `${entity}.${v.archived ? "archived" : "restored"}`, targetType: table, targetId: v.id, outcome: "success" });
  });
}

const EVIDENCE_TARGETS = { organization: "organization_id", investor: "investor_id", startup: "startup_id", report: "report_id", transaction: "transaction_id" } as const;
export type EvidenceTarget = keyof typeof EVIDENCE_TARGETS;

export const evidenceSchema = z.object({
  targetId: uuid,
  title: requiredText(300),
  url: optionalUrl,
  text: optionalText(20000),
  excerpt: optionalText(2000),
}).refine((v) => v.url || v.text, { message: "Add a link or paste the source text.", path: ["url"] });

/** Attaches a source (with an immutable first revision) as evidence for exactly one record. */
export async function attachEvidence(sql: Sql, actor: string, target: EvidenceTarget, input: unknown): Promise<void> {
  const v = parseOrThrow(evidenceSchema, input);
  const column = EVIDENCE_TARGETS[target];
  await withFounder(sql, actor, async (tx) => {
    const [src] = await tx<{ id: string }[]>`insert into agi.knowledge_source (kind, title, url, created_by) values (${v.url ? "url" : "text"}, ${v.title}, ${v.url}, ${actor}) returning id`;
    const [rev] = await tx<{ id: string }[]>`insert into agi.source_revision (source_id, revision, content_text, created_by) values (${src!.id}, 1, ${v.text}, ${actor}) returning id`;
    await tx.unsafe(`insert into agi.evidence (source_id, source_revision_id, excerpt, ${column}, created_by) values ($1, $2, $3, $4, $5)`, [src!.id, rev!.id, v.excerpt, v.targetId, actor]);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: `${target}.evidence_added`, targetType: target, targetId: v.targetId, outcome: "success" });
  });
}

export async function evidenceFor(sql: Sql, column: (typeof EVIDENCE_TARGETS)[EvidenceTarget], id: string) {
  return sql.unsafe(
    `select e.id, e.excerpt, e.verification, s.title, s.url, s.id as source_id from agi.evidence e join agi.knowledge_source s on s.id = e.source_id
      where e.${column} = $1 and e.archived_at is null order by e.created_at`,
    [id],
  );
}
