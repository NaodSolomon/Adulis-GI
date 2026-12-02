import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveControl, isoDate } from "@/components/directory";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { buttonClass } from "@/components/ui/button";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { label, toneForStatus } from "@/lib/labels";
import { ACCEPT, MAX_FILE_BYTES } from "@/server/storage/files";
import { getSource, VERIFICATION } from "@/server/data/sources";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { removeAttachmentAction, setEvidenceVerificationAction } from "../../knowledge-actions";
import { AttachmentUploader, SourceRevisionForm, VerificationForm } from "../../knowledge-forms";

export const metadata: Metadata = { title: "Source" };

const size = (n: unknown) => (n === null ? "" : Number(n) < 1024 * 1024 ? `${Math.max(1, Math.round(Number(n) / 1024))} KB` : `${(Number(n) / 1024 / 1024).toFixed(1)} MB`);
const when = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? ""));
const selectClass = "rounded-[var(--radius-control)] border border-line bg-surface px-2 py-1 text-sm text-fg";

export default async function SourcePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const { accountId } = await requireFounderPage("full", `/sources/${id}`);
  const data = await getSource(getSql()!, id);
  if (!data) notFound();
  const flags = await searchParams;
  const s = data.source;
  const archived = s.archived_at !== null;
  const path = `/sources/${id}`;
  return (
    <>
      <PageHeader
        title={String(s.title)}
        description={`${label(String(s.kind))} source · revision ${Number(s.current_revision)}`}
        breadcrumbs={[{ href: "/sources", label: "Sources" }, { label: String(s.title) }]}
        actions={<>{!archived && <Link href={`${path}/edit`} className={buttonClass("primary")}>Edit</Link>}<ArchiveControl entity="source" id={id} version={Number(s.version)} archived={archived} noun="source" /></>}
      />
      {flags.saved && <Notice tone="success">Saved.</Notice>}
      {flags.conflict && <Notice tone="danger">Someone else changed this record first. Review the latest version and try again.</Notice>}
      {archived && <Notice tone="warning">This source is archived; its revisions, files and citations are kept.</Notice>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Source">
          <DetailList items={[
            { label: "Verification", value: <StatusBadge tone={toneForStatus[String(s.verification)] ?? "neutral"}>{label(String(s.verification))}</StatusBadge> },
            { label: "Link", value: s.url ? <a className="break-all underline" href={String(s.url)} rel="noopener noreferrer nofollow" target="_blank">{String(s.url)}</a> : null },
            { label: "Publisher", value: s.publisher },
            { label: "Current revision", value: Number(s.current_revision) },
          ]} />
          {!archived && <details className="mt-2"><summary className="cursor-pointer text-sm font-medium">Change verification</summary><div className="mt-3"><VerificationForm id={id} version={Number(s.version)} current={String(s.verification)} /></div></details>}
        </Card>
        <Card title="Files">
          {data.attachments.length === 0 ? <p className="text-fg-muted">No files attached.</p> : (
            <ul className="flex flex-col gap-2">{data.attachments.map((a) => (
              <li key={String(a.id)} className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-all">
                  {a.state === "available" ? <a className="underline" href={`/api/v1/attachments/${String(a.id)}`} rel="noopener noreferrer">{String(a.file_name)}</a> : <span>{String(a.file_name)}</span>}
                  {" "}<span className="text-xs text-fg-muted">{size(a.size_bytes)}{a.revision ? ` · revision ${Number(a.revision)}` : ""}{a.uploader ? ` · ${String(a.uploader)}` : ""}</span>
                  {a.state !== "available" && <span className="ml-1"><StatusBadge tone={a.state === "rejected" ? "danger" : "neutral"}>{label(String(a.state))}</StatusBadge></span>}
                  {a.rejection_reason ? <span className="block text-xs text-fg-muted">{String(a.rejection_reason)}</span> : null}
                </span>
                {a.state === "available" && !archived && (
                  <form action={removeAttachmentAction}>
                    <input type="hidden" name="attachmentId" value={String(a.id)} />
                    <button type="submit" className="inline-flex min-h-6 min-w-6 items-center px-1 text-xs text-danger underline underline-offset-2" aria-label={`Remove file ${String(a.file_name)}`}>Remove</button>
                  </form>
                )}
              </li>
            ))}</ul>
          )}
          <p className="text-xs text-fg-muted">Downloads use a private link that expires within 60 seconds.</p>
          {!archived && <details><summary className="cursor-pointer text-sm font-medium">Attach a file</summary><div className="mt-3"><AttachmentUploader sourceId={id} accept={ACCEPT} maxBytes={MAX_FILE_BYTES} /></div></details>}
        </Card>
      </div>
      <Card title="Revisions">
        <p className="text-sm text-fg-muted">Each revision records what the source said when it was observed. Earlier revisions are never changed.</p>
        <ol className="flex flex-col gap-3">{data.revisions.map((r) => (
          <li key={String(r.id)} className="rounded-md border border-line p-3">
            <p className="text-sm"><span className="font-medium">Revision {Number(r.revision)}</span> · observed {r.observed_on ? isoDate(r.observed_on) : "date not recorded"} · recorded {when(r.created_at)}{r.author ? ` by ${String(r.author)}` : ""}</p>
            {r.note ? <p className="text-sm">{String(r.note)}</p> : null}
            {r.content_sha256 ? <p className="break-all text-xs text-fg-muted">SHA-256 {String(r.content_sha256)}</p> : null}
            {r.content_text ? <details className="mt-1"><summary className="cursor-pointer text-sm">Content</summary><p className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap break-words text-sm">{String(r.content_text)}</p></details> : null}
          </li>
        ))}</ol>
        {!archived && <details><summary className="cursor-pointer text-sm font-medium">Record a new revision</summary><div className="mt-3"><SourceRevisionForm sourceId={id} /></div></details>}
      </Card>
      <Card title="Cited by">
        {data.citations.length === 0 ? <p className="text-fg-muted">No records cite this source yet.</p> : (
          <ul className="flex flex-col gap-2">{data.citations.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>{label(c.target_type)}: {c.href ? <Link className="underline" href={c.href}>{c.target_label ?? "record"}</Link> : c.target_label}{c.excerpt ? <span className="block text-sm text-fg-muted">“{c.excerpt}”</span> : null}</span>
              <form action={setEvidenceVerificationAction} className="flex items-center gap-2">
                <input type="hidden" name="id" value={c.id} />
                <label className="text-xs text-fg-muted" htmlFor={`ev-${c.id}`}>Evidence</label>
                <select id={`ev-${c.id}`} name="verification" defaultValue={c.verification} className={selectClass}>
                  {VERIFICATION.map((v) => <option key={v} value={v}>{label(v)}</option>)}
                </select>
                <button type="submit" className={buttonClass("secondary")}>Set</button>
              </form>
            </li>
          ))}</ul>
        )}
      </Card>
      <NotesPanel accountId={accountId} target="source" targetId={id} returnPath={path} readOnly={archived} />
      <RevisionHistory entity="knowledge_source" id={id} />
    </>
  );
}
