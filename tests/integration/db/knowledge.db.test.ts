// Category: REAL PostgreSQL + mocked object storage. AGI-L1-005 sources, attachments, notes and history (synthetic).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import { attachEvidence, createInvestor, getInvestor, setRecordArchived, updateInvestor } from "@/server/data/directories";
import { recordHistory } from "@/server/data/history";
import { addNote, archiveNote, listNotes, updateNote } from "@/server/data/notes";
import {
  addSourceRevision, attachmentDownloadUrl, completeUpload, createSource, expirePendingAttachments, getSource, listSources, removeAttachment,
  requestUpload, setEvidenceVerification, setSourceVerification, updateSource,
} from "@/server/data/sources";
import { FakeStore } from "../../support/fake-store";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
let a: string; // founder A
let b: string; // founder B
const store = new FakeStore();
const enc = (s: string) => new TextEncoder().encode(s);

async function founder(email: string) {
  const [r] = await db.owner<{ id: string }[]>`insert into agi.account (auth_subject, email) values (gen_random_uuid(), ${email}) returning id`;
  return r!.id;
}

beforeAll(async () => {
  db = await createTestDb();
  a = await founder("know-a@example.invalid");
  b = await founder("know-b@example.invalid");
});
afterAll(async () => {
  await db?.drop();
});

describe("sources", () => {
  it("creates link and text sources, keeps revisions immutable and dated, and edits metadata with conflict detection", async () => {
    await expect(createSource(db.runtime, a, { title: "Nothing" })).rejects.toBeInstanceOf(ValidationError);
    await expect(createSource(db.runtime, a, { title: "Bad link", url: "javascript:alert(1)" })).rejects.toBeInstanceOf(ValidationError);
    const { id } = await createSource(db.runtime, a, { title: "Synthetic Call Page", url: "https://example.invalid/call", text: "Deadline 30 April", observedOn: "2026-11-01" });
    await addSourceRevision(db.runtime, b, { sourceId: id, text: "Deadline extended to 15 May", observedOn: "2026-11-20", note: "Deadline moved" });
    await expect(addSourceRevision(db.runtime, b, { sourceId: id })).rejects.toBeInstanceOf(ValidationError);
    const d = (await getSource(db.runtime, id))!;
    expect(d.source).toMatchObject({ kind: "url", current_revision: 2, verification: "unverified" });
    expect(d.revisions.map((r) => [r.revision, r.content_text, r.author])).toEqual([[2, "Deadline extended to 15 May", "know-b@example.invalid"], [1, "Deadline 30 April", "know-a@example.invalid"]]);
    await expect(db.runtime`update agi.source_revision set content_text = 'rewritten' where source_id = ${id}`).rejects.toMatchObject({ code: "42501" });
    await expect(updateSource(db.runtime, a, { id, version: d.source.version, title: "No link" })).rejects.toBeInstanceOf(ValidationError);
    await updateSource(db.runtime, a, { id, version: d.source.version, title: "Synthetic Call Page (official)", url: "https://example.invalid/call" });
    await expect(updateSource(db.runtime, a, { id, version: d.source.version, title: "Stale", url: "https://example.invalid/call" })).rejects.toBeInstanceOf(ConflictError);
    const v = (await getSource(db.runtime, id))!.source.version;
    await setSourceVerification(db.runtime, a, { id, version: v, verification: "verified" });
    expect((await listSources(db.runtime, { q: "Synthetic Call Page", type: "verified" })).total).toBe(1);
    expect((await listSources(db.runtime, { q: "Synthetic Call Page", type: "disputed" })).total).toBe(0);
    await setRecordArchived(db.runtime, a, "source", { id, version: v + 1, archived: true });
    expect((await listSources(db.runtime, { q: "Synthetic Call Page" })).total).toBe(0);
  });

  it("shows which records cite a source and sets evidence verification", async () => {
    const { id: inv } = await createInvestor(db.runtime, a, { name: "Synthetic Cited Fund" });
    await attachEvidence(db.runtime, a, "investor", { targetId: inv, title: "Synthetic Fund Site", url: "https://example.invalid/fund", excerpt: "Seed stage" });
    const sourceId = String((await getInvestor(db.runtime, inv))!.evidence[0]!.source_id);
    const s = (await getSource(db.runtime, sourceId))!;
    expect(s.citations).toHaveLength(1);
    expect(s.citations[0]).toMatchObject({ target_type: "investor", target_label: "Synthetic Cited Fund", href: `/investors/${inv}`, verification: "unverified" });
    await setEvidenceVerification(db.runtime, b, { id: s.citations[0]!.id, verification: "partially_verified" });
    expect((await getSource(db.runtime, sourceId))!.citations[0]!.verification).toBe("partially_verified");
    await expect(setEvidenceVerification(db.runtime, b, { id: crypto.randomUUID(), verification: "verified" })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("notes (owner-private by database policy)", () => {
  it("keeps private notes invisible and unchangeable to the other founder in every path", async () => {
    const { id: inv } = await createInvestor(db.runtime, a, { name: "Synthetic Noted Fund" });
    await addNote(db.runtime, a, "investor", { targetId: inv, body: "SYNTHETIC-PRIVATE-A thoughts", visibility: "private" });
    await addNote(db.runtime, a, "investor", { targetId: inv, body: "Shared context for everyone", visibility: "shared" });
    await addNote(db.runtime, b, "investor", { targetId: inv, body: "SYNTHETIC-PRIVATE-B thoughts" });
    const forA = await listNotes(db.runtime, a, "investor", inv);
    const forB = await listNotes(db.runtime, b, "investor", inv);
    expect(forA.map((n) => n.body).sort()).toEqual(["SYNTHETIC-PRIVATE-A thoughts", "Shared context for everyone"]);
    expect(forB.map((n) => n.body).sort()).toEqual(["SYNTHETIC-PRIVATE-B thoughts", "Shared context for everyone"]);
    const privateA = forA.find((n) => n.visibility === "private")!;
    const sharedA = forA.find((n) => n.visibility === "shared")!;
    // B can neither edit nor archive A's notes, private or shared.
    await expect(updateNote(db.runtime, b, { id: privateA.id, version: privateA.version, body: "hijack" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateNote(db.runtime, b, { id: sharedA.id, version: sharedA.version, body: "hijack" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(archiveNote(db.runtime, b, { id: privateA.id })).rejects.toBeInstanceOf(NotFoundError);
    // Raw runtime queries: no acting founder sees nothing; founder B never sees A's private note, even by id.
    expect(await db.runtime`select id from agi.note where id = ${privateA.id}`).toHaveLength(0);
    const raw = await db.runtime.begin(async (tx) => {
      await tx`select set_config('agi.account_id', ${b}, true)`;
      return tx`select body from agi.note where body like 'SYNTHETIC-PRIVATE-A%'`;
    });
    expect(raw).toHaveLength(0);
    // Neither change history nor the audit trail holds note text.
    expect(await db.owner`select 1 from agi.record_revision where entity_type = 'note' or snapshot::text like '%SYNTHETIC-PRIVATE%'`).toHaveLength(0);
    expect(await db.owner`select 1 from agi.audit_event where to_jsonb(audit_event)::text like '%SYNTHETIC-PRIVATE%'`).toHaveLength(0);
    // The author can edit (with a version check), make private, and archive.
    await updateNote(db.runtime, a, { id: sharedA.id, version: sharedA.version, body: "Now private", visibility: "private" });
    await expect(updateNote(db.runtime, a, { id: sharedA.id, version: sharedA.version, body: "stale" })).rejects.toBeInstanceOf(ValidationError);
    expect((await listNotes(db.runtime, b, "investor", inv)).map((n) => n.body)).toEqual(["SYNTHETIC-PRIVATE-B thoughts"]);
    await archiveNote(db.runtime, a, { id: privateA.id });
    expect((await listNotes(db.runtime, a, "investor", inv)).map((n) => n.body)).toEqual(["Now private"]);
  });

  it("rejects empty notes and unknown targets", async () => {
    await expect(addNote(db.runtime, a, "investor", { targetId: crypto.randomUUID(), body: "orphan" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(addNote(db.runtime, a, "investor", { targetId: crypto.randomUUID(), body: "  " })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("change history", () => {
  it("records each version with its changed fields and author", async () => {
    const { id } = await createInvestor(db.runtime, a, { name: "Synthetic History Fund" });
    const v = (await getInvestor(db.runtime, id))!.investor.version;
    await updateInvestor(db.runtime, b, { id, version: v, name: "Synthetic History Fund", thesis: "Marketplaces" });
    const h = await recordHistory(db.runtime, "investor", id);
    expect(h.map((e) => e.version)).toEqual([2, 1]);
    expect(h[0]).toMatchObject({ by: "know-b@example.invalid", created: false });
    expect(h[0]!.changes.map((c) => c.field)).toEqual(["thesis"]);
    expect(h[1]!.created).toBe(true);
  });
});

describe("attachments (mocked storage)", () => {
  let sourceId: string;
  beforeAll(async () => {
    ({ id: sourceId } = await createSource(db.runtime, a, { title: "Synthetic Attachment Source", text: "Programme brochure" }));
  });

  it("validates type, size and name before issuing an upload URL", async () => {
    await expect(requestUpload(db.runtime, store, a, { sourceId, fileName: "run.exe", size: 10 })).rejects.toBeInstanceOf(ValidationError);
    await expect(requestUpload(db.runtime, store, a, { sourceId, fileName: "page.html", size: 10 })).rejects.toBeInstanceOf(ValidationError);
    await expect(requestUpload(db.runtime, store, a, { sourceId, fileName: "big.pdf", size: 10 * 1024 * 1024 + 1 })).rejects.toBeInstanceOf(ValidationError);
    await expect(requestUpload(db.runtime, store, a, { sourceId, fileName: "empty.pdf", size: 0 })).rejects.toBeInstanceOf(ValidationError);
    await expect(requestUpload(db.runtime, store, a, { sourceId: crypto.randomUUID(), fileName: "a.pdf", size: 10 })).rejects.toBeInstanceOf(NotFoundError);
    const t = await requestUpload(db.runtime, store, a, { sourceId, fileName: "../../Synthetic Brochure.PDF", size: 9 });
    expect(t.mediaType).toBe("application/pdf");
    const [row] = await db.owner`select file_name, storage_key, state from agi.attachment where id = ${t.attachmentId}`;
    expect(row).toMatchObject({ file_name: "Synthetic Brochure.PDF", storage_key: `sources/${sourceId}/${t.attachmentId}`, state: "pending" });
  });

  it("stores a verified file as a new source revision and issues a 60-second download URL", async () => {
    const t = await requestUpload(db.runtime, store, a, { sourceId, fileName: "brochure.pdf", size: 9 });
    await expect(completeUpload(db.runtime, store, a, { attachmentId: t.attachmentId })).rejects.toBeInstanceOf(ValidationError); // nothing uploaded yet
    store.put(`sources/${sourceId}/${t.attachmentId}`, enc("%PDF-1.7\nsynthetic"));
    await expect(completeUpload(db.runtime, store, b, { attachmentId: t.attachmentId })).rejects.toBeInstanceOf(NotFoundError); // not B's upload
    expect(await completeUpload(db.runtime, store, a, { attachmentId: t.attachmentId })).toEqual({ status: "available" });
    await expect(completeUpload(db.runtime, store, a, { attachmentId: t.attachmentId })).rejects.toBeInstanceOf(NotFoundError);
    const d = (await getSource(db.runtime, sourceId))!;
    const file = d.attachments.find((x) => x.id === t.attachmentId)!;
    expect(file).toMatchObject({ state: "available", size_bytes: "18", revision: d.source.current_revision });
    expect(d.revisions[0]).toMatchObject({ content_sha256: file.sha256, note: "File attached: brochure.pdf" });
    expect(await attachmentDownloadUrl(db.runtime, store, b, t.attachmentId)).toContain("expires=60");
    expect(store.downloads.at(-1)).toMatchObject({ fileName: "brochure.pdf", seconds: 60 });
    // Size and hash are immutable once stored; the row cannot be deleted.
    await expect(db.runtime`update agi.attachment set sha256 = ${"0".repeat(64)} where id = ${t.attachmentId}`).rejects.toMatchObject({ code: "42501" });
    await expect(db.owner`delete from agi.attachment where id = ${t.attachmentId}`).rejects.toMatchObject({ code: "42501" });
    await removeAttachment(db.runtime, store, b, { attachmentId: t.attachmentId });
    expect(store.objects.has(`sources/${sourceId}/${t.attachmentId}`)).toBe(false);
    expect(await attachmentDownloadUrl(db.runtime, store, a, t.attachmentId)).toBeNull();
    await expect(db.runtime`update agi.attachment set state = 'available' where id = ${t.attachmentId}`).rejects.toMatchObject({ code: "42501" });
    await expect(removeAttachment(db.runtime, store, a, { attachmentId: t.attachmentId })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects and deletes a file whose content doesn't match its type", async () => {
    const t = await requestUpload(db.runtime, store, a, { sourceId, fileName: "disguised.png", size: 20 });
    const key = `sources/${sourceId}/${t.attachmentId}`;
    store.put(key, enc("<html><script>alert(1)</script>"));
    expect(await completeUpload(db.runtime, store, a, { attachmentId: t.attachmentId })).toEqual({ status: "rejected", reason: "The file content doesn't match its type." });
    expect(store.objects.has(key)).toBe(false);
    expect(await attachmentDownloadUrl(db.runtime, store, a, t.attachmentId)).toBeNull();
  });

  it("limits concurrent pending uploads per founder and enforces the storage quota", async () => {
    const { id: src } = await createSource(db.runtime, b, { title: "Synthetic Quota Source", text: "x" });
    for (let i = 0; i < 5; i++) await requestUpload(db.runtime, store, b, { sourceId: src, fileName: `f${i}.txt`, size: 1 });
    await expect(requestUpload(db.runtime, store, b, { sourceId: src, fileName: "f6.txt", size: 1 })).rejects.toBeInstanceOf(ValidationError);
    // Fill the quota with synthetic metadata rows (no bytes needed) and confirm the next upload is refused.
    const [rev] = await db.owner<{ id: string }[]>`select id from agi.source_revision where source_id = ${src} limit 1`;
    await db.owner`
      insert into agi.attachment (id, source_id, source_revision_id, file_name, media_type, declared_size, size_bytes, sha256, storage_key, state, created_by, completed_at)
      select g, ${src}, ${rev!.id}, 'filler.pdf', 'application/pdf', 10485760, 10485760, ${"a".repeat(64)}, 'sources/' || ${src} || '/' || g, 'available', ${a}, now()
        from (select gen_random_uuid() as g from generate_series(1, 70)) s`;
    await expect(requestUpload(db.runtime, store, a, { sourceId, fileName: "one-more.pdf", size: 1 })).rejects.toBeInstanceOf(ValidationError);
    await db.owner`update agi.attachment set state = 'removed', removed_at = now(), removed_by = ${a} where file_name = 'filler.pdf'`;
  });

  it("expires abandoned uploads and refuses uploads to archived sources", async () => {
    const id = crypto.randomUUID();
    const key = `sources/${sourceId}/${id}`;
    await db.owner`insert into agi.attachment (id, source_id, file_name, media_type, declared_size, storage_key, created_by, created_at)
                   values (${id}, ${sourceId}, 'old.pdf', 'application/pdf', 5, ${key}, ${a}, now() - interval '3 hours')`;
    store.put(key, enc("%PDF-partial"));
    expect(await expirePendingAttachments(db.runtime, store)).toBeGreaterThanOrEqual(1);
    expect(store.objects.has(key)).toBe(false);
    expect((await db.owner`select state from agi.attachment where id = ${id}`)[0]).toMatchObject({ state: "rejected" });
    const v = (await getSource(db.runtime, sourceId))!.source.version;
    await setRecordArchived(db.runtime, a, "source", { id: sourceId, version: v, archived: true });
    await expect(requestUpload(db.runtime, store, a, { sourceId, fileName: "late.pdf", size: 5 })).rejects.toBeInstanceOf(ValidationError);
  });
});
