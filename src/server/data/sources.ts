// Knowledge sources (AGI-L1-005): manual URL and pasted-text sources, immutable content revisions with dated
// observations, verification states, citations, and private attachments (D-22/D-23). No URL fetching, no AI.
import type { Sql } from "postgres";
import { z } from "zod";
import { recordAudit } from "@/server/auth/audit";
import type { ObjectStore } from "@/server/storage/object-store";
import {
  contentMatches, DOWNLOAD_URL_SECONDS, extensionOf, isMediaType, MAX_FILE_BYTES, MAX_PENDING_PER_ACCOUNT, MEDIA_TYPES, type MediaType,
  PENDING_TTL_MS, safeFileName, sha256Hex, STORAGE_QUOTA_BYTES,
} from "@/server/storage/files";
import {
  assertUpdated, emptyToNull, NotFoundError, optionalDate, optionalText, optionalUrl, parseOrThrow, requiredText, uuid, ValidationError, version,
  withFounder,
} from "./common";

export const VERIFICATION = ["unverified", "partially_verified", "verified", "disputed"] as const;
export const PAGE_SIZE = 25;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const listInput = z.object({
  q: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 200) : ""), z.string()).default(""),
  type: z.preprocess(emptyToNull, z.enum(VERIFICATION).nullable()).default(null),
  archived: z.preprocess((v) => v === "1" || v === "true", z.boolean()).default(false),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

const sourceSchema = z.object({
  title: requiredText(300),
  url: optionalUrl,
  publisher: optionalText(300),
  text: optionalText(200_000),
  observedOn: optionalDate,
}).superRefine((v, ctx) => {
  if (!v.url && !v.text) ctx.addIssue({ code: "custom", path: ["url"], message: "Enter a link or paste the source text." });
});

export async function createSource(sql: Sql, actor: string, input: unknown): Promise<{ id: string }> {
  const v = parseOrThrow(sourceSchema, input);
  return withFounder(sql, actor, async (tx) => {
    const [s] = await tx<{ id: string }[]>`
      insert into agi.knowledge_source (kind, title, url, publisher, created_by) values (${v.url ? "url" : "text"}, ${v.title}, ${v.url}, ${v.publisher}, ${actor}) returning id`;
    await tx`insert into agi.source_revision (source_id, revision, content_text, observed_on, created_by) values (${s!.id}, 1, ${v.text}, ${v.observedOn}, ${actor})`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "source.created", targetType: "knowledge_source", targetId: s!.id, outcome: "success" });
    return { id: s!.id };
  });
}

/** Metadata only; the content itself changes through new revisions, never in place. */
export async function updateSource(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, title: requiredText(300), url: optionalUrl, publisher: optionalText(300) }), input);
  await withFounder(sql, actor, async (tx) => {
    const [s] = await tx<{ kind: string }[]>`select kind from agi.knowledge_source where id = ${v.id}`;
    if (!s) throw new NotFoundError();
    if (s.kind === "url" && !v.url) throw new ValidationError({ url: "A link source needs its link." });
    await assertUpdated(await tx`update agi.knowledge_source set title = ${v.title}, url = ${v.url}, publisher = ${v.publisher}, updated_by = ${actor}
                                 where id = ${v.id} and version = ${v.version}`);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "source.updated", targetType: "knowledge_source", targetId: v.id, outcome: "success" });
  });
}

export async function setSourceVerification(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ id: uuid, version, verification: z.enum(VERIFICATION) }), input);
  await withFounder(sql, actor, async (tx) => {
    await assertUpdated(await tx`update agi.knowledge_source set verification = ${v.verification}, updated_by = ${actor} where id = ${v.id} and version = ${v.version}`);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "source.verification_set", targetType: "knowledge_source", targetId: v.id, outcome: "success" });
  });
}

async function nextRevision(tx: import("./common").Tx, sourceId: string): Promise<number> {
  const [s] = await tx<{ current_revision: number }[]>`select current_revision from agi.knowledge_source where id = ${sourceId} for update`;
  if (!s) throw new NotFoundError();
  const [m] = await tx<{ n: number }[]>`select coalesce(max(revision), 0)::int as n from agi.source_revision where source_id = ${sourceId}`;
  return Math.max(s.current_revision, m!.n) + 1;
}

/** Records what the source said on a date. Earlier revisions are immutable and stay visible. */
export async function addSourceRevision(sql: Sql, actor: string, input: unknown): Promise<void> {
  const v = parseOrThrow(z.object({ sourceId: uuid, text: optionalText(200_000), observedOn: optionalDate, note: optionalText(2000) }).superRefine((x, ctx) => {
    if (!x.text && !x.note) ctx.addIssue({ code: "custom", path: ["text"], message: "Paste the changed content or describe the observation." });
  }), input);
  await withFounder(sql, actor, async (tx) => {
    const n = await nextRevision(tx, v.sourceId);
    await tx`insert into agi.source_revision (source_id, revision, content_text, observed_on, note, created_by) values (${v.sourceId}, ${n}, ${v.text}, ${v.observedOn}, ${v.note}, ${actor})`;
    await tx`update agi.knowledge_source set current_revision = ${n}, updated_by = ${actor} where id = ${v.sourceId}`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "source.revision_added", targetType: "knowledge_source", targetId: v.sourceId, outcome: "success" });
  });
}

export async function setEvidenceVerification(sql: Sql, actor: string, input: unknown): Promise<{ sourceId: string }> {
  const v = parseOrThrow(z.object({ id: uuid, verification: z.enum(VERIFICATION) }), input);
  return withFounder(sql, actor, async (tx) => {
    const [e] = await tx<{ source_id: string }[]>`update agi.evidence set verification = ${v.verification} where id = ${v.id} and archived_at is null returning source_id`;
    if (!e) throw new NotFoundError();
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "evidence.verification_set", targetType: "evidence", targetId: v.id, outcome: "success" });
    return { sourceId: e.source_id };
  });
}

export async function listSources(sql: Sql, input: unknown) {
  const f = parseOrThrow(listInput, input);
  const rows = await sql<{ id: string; title: string; kind: string; url: string | null; publisher: string | null; verification: string; current_revision: number; citations: number; files: number; total: number }[]>`
    select s.id, s.title, s.kind, s.url, s.publisher, s.verification, s.current_revision,
           (select count(*) from agi.evidence e where e.source_id = s.id and e.archived_at is null)::int as citations,
           (select count(*) from agi.attachment a where a.source_id = s.id and a.state = 'available')::int as files,
           count(*) over ()::int as total
      from agi.knowledge_source s
     where (${f.archived} and s.archived_at is not null or not ${f.archived} and s.archived_at is null)
       and (${f.q} = '' or s.title ilike ${like(f.q)} or s.url ilike ${like(f.q)} or s.publisher ilike ${like(f.q)})
       and (${f.type}::text is null or s.verification::text = ${f.type})
     order by s.updated_at desc, s.id
     limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`;
  return { rows, total: rows[0]?.total ?? 0, page: f.page };
}

const TARGET_HREF: Record<string, (id: string, extra: string | null) => string | null> = {
  opportunity: (id) => `/opportunities/${id}`,
  programme: () => null,
  organization: (id) => `/organizations/${id}`,
  investor: (id) => `/investors/${id}`,
  startup: (id) => `/startups/${id}`,
  funding_event: (_id, startup) => (startup ? `/startups/${startup}` : null),
  report: (id) => `/funding-reports/${id}`,
};

export async function getSource(sql: Sql, id: string) {
  if (!uuid.safeParse(id).success) return null;
  const [source] = await sql`select * from agi.knowledge_source where id = ${id}`;
  if (!source) return null;
  const [revisions, attachments, citations] = await Promise.all([
    sql`select r.*, a.email as author from agi.source_revision r left join agi.account a on a.id = r.created_by where r.source_id = ${id} order by r.revision desc`,
    sql`select t.id, t.file_name, t.media_type, t.size_bytes, t.sha256, t.state, t.rejection_reason, t.created_at, t.completed_at, r.revision, a.email as uploader
          from agi.attachment t left join agi.source_revision r on r.id = t.source_revision_id left join agi.account a on a.id = t.created_by
         where t.source_id = ${id} and (t.state <> 'pending' or t.created_at > now() - make_interval(secs => ${PENDING_TTL_MS / 1000})) order by t.created_at desc`,
    sql<{ id: string; excerpt: string | null; verification: string; target_type: string; target_id: string; target_label: string | null; extra: string | null }[]>`
      select e.id, e.excerpt, e.verification,
             case when e.cycle_id is not null then 'opportunity' when e.master_id is not null then 'programme' when e.organization_id is not null then 'organization'
                  when e.investor_id is not null then 'investor' when e.startup_id is not null then 'startup' when e.transaction_id is not null then 'funding_event'
                  else 'report' end as target_type,
             coalesce(e.cycle_id, e.master_id, e.organization_id, e.investor_id, e.startup_id, e.transaction_id, e.report_id) as target_id,
             coalesce(m1.name || ' · ' || c.cycle_label, m2.name, o.name, i.name, s.name, ts.name, r.title) as target_label,
             ft.startup_id as extra
        from agi.evidence e
        left join agi.program_cycle c on c.id = e.cycle_id left join agi.opportunity_master m1 on m1.id = c.master_id
        left join agi.opportunity_master m2 on m2.id = e.master_id
        left join agi.organization o on o.id = e.organization_id
        left join agi.investor i on i.id = e.investor_id
        left join agi.startup s on s.id = e.startup_id
        left join agi.funding_transaction ft on ft.id = e.transaction_id left join agi.startup ts on ts.id = ft.startup_id
        left join agi.funding_report r on r.id = e.report_id
       where e.source_id = ${id} and e.archived_at is null order by e.created_at`,
  ]);
  return { source, revisions, attachments, citations: citations.map((c) => ({ ...c, href: TARGET_HREF[c.target_type]!(c.target_id, c.extra) })) };
}

// ---------------- Attachments ----------------
const uploadRequest = z.object({ sourceId: uuid, fileName: z.string().min(1).max(1000), size: z.coerce.number().int() });

export type UploadTicket = { attachmentId: string; uploadUrl: string; mediaType: MediaType };

/** Reserves quota and returns a one-object upload URL. The type is derived from the extension, not the browser. */
export async function requestUpload(sql: Sql, store: ObjectStore, actor: string, input: unknown): Promise<UploadTicket> {
  const v = parseOrThrow(uploadRequest, input);
  const fileName = safeFileName(v.fileName);
  const ext = extensionOf(fileName);
  const mediaType = (Object.keys(MEDIA_TYPES) as MediaType[]).find((t) => (MEDIA_TYPES[t].ext as readonly string[]).includes(ext));
  if (!mediaType || !isMediaType(mediaType)) throw new ValidationError({ file: "This file type isn't accepted. Use PDF, PNG, JPEG, WebP, text, CSV, Word or Excel." });
  if (v.size < 1) throw new ValidationError({ file: "The file is empty." });
  if (v.size > MAX_FILE_BYTES) throw new ValidationError({ file: "Files can be at most 10 MB." });
  return withFounder(sql, actor, async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('agi.attachment_quota'))`;
    const [s] = await tx<{ archived_at: Date | null }[]>`select archived_at from agi.knowledge_source where id = ${v.sourceId}`;
    if (!s) throw new NotFoundError();
    if (s.archived_at) throw new ValidationError({ file: "Restore the source before adding files." });
    const [use] = await tx<{ used: string; pending: number }[]>`
      select coalesce(sum(coalesce(size_bytes, declared_size)) filter (where state = 'available' or (state = 'pending' and created_at > now() - make_interval(secs => ${PENDING_TTL_MS / 1000}))), 0)::text as used,
             count(*) filter (where state = 'pending' and created_by = ${actor} and created_at > now() - make_interval(secs => ${PENDING_TTL_MS / 1000})) ::int as pending
        from agi.attachment`;
    if (use!.pending >= MAX_PENDING_PER_ACCOUNT) throw new ValidationError({ file: "Finish or wait for your other uploads first." });
    if (Number(use!.used) + v.size > STORAGE_QUOTA_BYTES) throw new ValidationError({ file: "Attachment storage is full (the free-tier safety limit). Remove files or ask an operator to move storage." });
    const attachmentId = crypto.randomUUID();
    const key = `sources/${v.sourceId}/${attachmentId}`;
    await tx`insert into agi.attachment (id, source_id, file_name, media_type, declared_size, storage_key, created_by)
             values (${attachmentId}, ${v.sourceId}, ${fileName}, ${mediaType}, ${v.size}, ${key}, ${actor})`;
    const uploadUrl = await store.createUploadUrl(key);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "attachment.upload_requested", targetType: "attachment", targetId: attachmentId, outcome: "success" });
    return { attachmentId, uploadUrl, mediaType };
  });
}

/** Verifies the stored bytes (size, type, hash), then records them as a new immutable source revision. */
export async function completeUpload(sql: Sql, store: ObjectStore, actor: string, input: unknown): Promise<{ status: "available" } | { status: "rejected"; reason: string }> {
  const v = parseOrThrow(z.object({ attachmentId: uuid }), input);
  return withFounder(sql, actor, async (tx) => {
    const [a] = await tx<{ id: string; source_id: string; file_name: string; media_type: MediaType; storage_key: string; state: string; created_by: string; created_at: Date }[]>`
      select id, source_id, file_name, media_type, storage_key, state, created_by, created_at from agi.attachment where id = ${v.attachmentId} for update`;
    if (!a || a.state !== "pending" || a.created_by !== actor) throw new NotFoundError();
    const bytes = await store.read(a.storage_key);
    if (!bytes) throw new ValidationError({ file: "The upload didn't arrive. Try again." });
    const reason = bytes.byteLength > MAX_FILE_BYTES ? "The file is larger than 10 MB." : !contentMatches(bytes, a.media_type) ? "The file content doesn't match its type." : null;
    if (reason) {
      await store.remove(a.storage_key);
      await tx`update agi.attachment set state = 'rejected', rejection_reason = ${reason}, completed_at = now() where id = ${a.id}`;
      await recordAudit(tx, { actorType: "account", actorId: actor, action: "attachment.rejected", targetType: "attachment", targetId: a.id, outcome: "failure" });
      return { status: "rejected" as const, reason };
    }
    const hash = await sha256Hex(bytes);
    const n = await nextRevision(tx, a.source_id);
    const [rev] = await tx<{ id: string }[]>`
      insert into agi.source_revision (source_id, revision, content_sha256, note, created_by) values (${a.source_id}, ${n}, ${hash}, ${`File attached: ${a.file_name}`}, ${actor}) returning id`;
    await tx`update agi.knowledge_source set current_revision = ${n}, updated_by = ${actor} where id = ${a.source_id}`;
    await tx`update agi.attachment set state = 'available', size_bytes = ${bytes.byteLength}, sha256 = ${hash}, source_revision_id = ${rev!.id}, completed_at = now() where id = ${a.id}`;
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "attachment.stored", targetType: "attachment", targetId: a.id, outcome: "success" });
    return { status: "available" as const };
  });
}

/** Deletes the stored bytes; the metadata and hash stay as history. */
export async function removeAttachment(sql: Sql, store: ObjectStore, actor: string, input: unknown): Promise<{ sourceId: string }> {
  const v = parseOrThrow(z.object({ attachmentId: uuid }), input);
  return withFounder(sql, actor, async (tx) => {
    const [a] = await tx<{ source_id: string; storage_key: string }[]>`
      update agi.attachment set state = 'removed', removed_at = now(), removed_by = ${actor} where id = ${v.attachmentId} and state in ('available', 'pending') returning source_id, storage_key`;
    if (!a) throw new NotFoundError();
    await store.remove(a.storage_key);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "attachment.removed", targetType: "attachment", targetId: v.attachmentId, outcome: "success" });
    return { sourceId: a.source_id };
  });
}

/** A download URL valid for at most 60 seconds, issued only after server-side authorization (D-23). */
export async function attachmentDownloadUrl(sql: Sql, store: ObjectStore, actor: string, attachmentId: string): Promise<string | null> {
  if (!uuid.safeParse(attachmentId).success) return null;
  return withFounder(sql, actor, async (tx) => {
    const [a] = await tx<{ storage_key: string; file_name: string }[]>`select storage_key, file_name from agi.attachment where id = ${attachmentId} and state = 'available'`;
    if (!a) return null;
    const url = await store.createDownloadUrl(a.storage_key, a.file_name, DOWNLOAD_URL_SECONDS);
    await recordAudit(tx, { actorType: "account", actorId: actor, action: "attachment.download_issued", targetType: "attachment", targetId: attachmentId, outcome: "success" });
    return url;
  });
}

/** Operator cleanup: abandoned uploads stop reserving quota and their partial objects are deleted. */
export async function expirePendingAttachments(sql: Sql, store: ObjectStore): Promise<number> {
  const stale = await sql<{ id: string; storage_key: string }[]>`
    select id, storage_key from agi.attachment where state = 'pending' and created_at <= now() - make_interval(secs => ${PENDING_TTL_MS / 1000})`;
  for (const a of stale) {
    await store.remove(a.storage_key).catch(() => undefined); // the object may never have been uploaded
    await sql`update agi.attachment set state = 'rejected', rejection_reason = 'Upload not completed in time.', completed_at = now() where id = ${a.id} and state = 'pending'`;
  }
  return stale.length;
}
