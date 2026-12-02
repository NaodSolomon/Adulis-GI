// Notes and change-history panels shared by every record page (AGI-L1-005).
import { archiveNoteAction } from "@/app/(protected)/knowledge-actions";
import { NoteEditForm, NoteForm } from "@/app/(protected)/knowledge-forms";
import { StatusBadge } from "@/components/ui/feedback";
import { Card } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { recordHistory, type HistoryEntity } from "@/server/data/history";
import { listNotes, type NoteTarget } from "@/server/data/notes";
import { getSql } from "@/server/auth/runtime";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ") + " UTC";

export async function NotesPanel({ accountId, target, targetId, returnPath, readOnly = false }: { accountId: string; target: NoteTarget; targetId: string; returnPath: string; readOnly?: boolean }) {
  const notes = await listNotes(getSql()!, accountId, target, targetId);
  return (
    <Card title="Notes">
      {notes.length === 0 ? <p className="text-fg-muted">No notes yet. Private notes are visible only to you; shared notes to all founders.</p> : (
        <ul className="flex flex-col gap-3">{notes.map((n) => {
          const mine = n.author_id === accountId;
          return (
            <li key={n.id} className="rounded-md border border-line p-3">
              <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                <StatusBadge tone={n.visibility === "private" ? "warning" : "info"}>{n.visibility === "private" ? "Private" : "Shared"}</StatusBadge>
                <span>{mine ? "You" : n.author}</span>
                <span>{when(n.updated_at)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
              {mine && !readOnly && (
                <div className="mt-2 flex flex-wrap items-start gap-3">
                  <details><summary className="cursor-pointer text-sm">Edit</summary><div className="mt-2"><NoteEditForm note={n} returnPath={returnPath} /></div></details>
                  <form action={archiveNoteAction}>
                    <input type="hidden" name="id" value={n.id} />
                    <input type="hidden" name="returnPath" value={returnPath} />
                    <button type="submit" className="inline-flex min-h-6 items-center px-1 text-sm text-danger underline underline-offset-2">Remove note</button>
                  </form>
                </div>
              )}
            </li>
          );
        })}</ul>
      )}
      {!readOnly && <details className="mt-1"><summary className="cursor-pointer text-sm font-medium">Add a note</summary><div className="mt-3"><NoteForm target={target} targetId={targetId} returnPath={returnPath} /></div></details>}
    </Card>
  );
}

const show = (v: unknown) => {
  if (v === null || v === undefined || v === "") return "empty";
  const s = typeof v === "string" ? (/^[a-z_]+$/.test(v) ? label(v) : v) : JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
};

export async function RevisionHistory({ entity, id, title = "Change history" }: { entity: HistoryEntity; id: string; title?: string }) {
  const entries = await recordHistory(getSql()!, entity, id);
  return (
    <details className="rounded-lg border border-line bg-surface p-4">
      <summary className="cursor-pointer font-semibold">{title} ({entries.length})</summary>
      {entries.length === 0 ? <p className="mt-2 text-fg-muted">No recorded changes.</p> : (
        <ol className="mt-3 flex flex-col gap-2 text-sm">{entries.map((e) => (
          <li key={e.version}>
            <span className="font-medium">Version {e.version}</span> · {when(e.changedAt)} · {e.by ?? "system"}
            {e.created ? <span> · created</span> : e.changes.length === 0 ? <span className="text-fg-muted"> · no visible field changes</span> : (
              <ul className="ml-4 list-disc">{e.changes.map((c) => <li key={c.field}>{label(c.field)}: <span className="text-fg-muted">{show(c.from)}</span> → {show(c.to)}</li>)}</ul>
            )}
          </li>
        ))}</ol>
      )}
    </details>
  );
}
