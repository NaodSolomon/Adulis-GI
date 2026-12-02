"use client";
import { useRouter } from "next/navigation";
import { useActionState, useState, type SubmitEvent } from "react";
import { buttonClass } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/feedback";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/action-state";
import { options } from "@/lib/labels";
import { FormFeedback } from "./directory-forms";
import {
  addNoteAction, addSourceRevisionAction, completeUploadAction, requestUploadAction, saveSourceAction, setSourceVerificationAction, updateNoteAction,
} from "./knowledge-actions";

const initial: ActionState = {};
const val = (s: ActionState, k: string, fallback: string | null | undefined = "") => s.values?.[k] ?? fallback ?? "";
const err = (s: ActionState, k: string) => s.fieldErrors?.[k];
const VERIFICATION = ["unverified", "partially_verified", "verified", "disputed"];

export interface SourceValues { id?: string; version?: number; kind?: string; title?: string; url?: string | null; publisher?: string | null }

export function SourceForm({ initialValues }: { initialValues?: SourceValues }) {
  const [state, action] = useActionState(saveSourceAction, initial);
  const i = initialValues ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" aria-label={i.id ? "Edit source" : "New source"}>
      {i.id && <><input type="hidden" name="id" value={i.id} /><input type="hidden" name="version" value={i.version} /></>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Title" name="title" defaultValue={val(state, "title", i.title)} error={err(state, "title")} maxLength={300} />
        <TextField label="Publisher" name="publisher" optional defaultValue={val(state, "publisher", i.publisher)} error={err(state, "publisher")} />
        <TextField label="Link" name="url" type="url" optional={i.kind !== "url"} defaultValue={val(state, "url", i.url)} error={err(state, "url")} hint={i.id ? undefined : "AGI never fetches the link; paste what it says below."} />
        {!i.id && <TextField label="Observed on" name="observedOn" type="date" optional defaultValue={val(state, "observedOn")} error={err(state, "observedOn")} hint="The date you read this content." />}
      </div>
      {!i.id && <TextAreaField label="Source text" name="text" optional defaultValue={val(state, "text")} error={err(state, "text")} hint="A link or pasted text is required." />}
      <FormFeedback state={state} />
      <div><SubmitButton>{i.id ? "Save changes" : "Create source"}</SubmitButton></div>
    </form>
  );
}

export function SourceRevisionForm({ sourceId }: { sourceId: string }) {
  const [state, action] = useActionState(addSourceRevisionAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Record a new revision">
      <input type="hidden" name="sourceId" value={sourceId} />
      <TextAreaField label="Changed content" name="text" optional defaultValue={val(state, "text")} error={err(state, "text")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Observed on" name="observedOn" type="date" optional defaultValue={val(state, "observedOn")} error={err(state, "observedOn")} />
        <TextField label="What changed" name="note" optional defaultValue={val(state, "note")} error={err(state, "note")} />
      </div>
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Record revision</SubmitButton></div>
    </form>
  );
}

export function VerificationForm({ id, version, current }: { id: string; version: number; current: string }) {
  const [state, action] = useActionState(setSourceVerificationAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Source verification">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <SelectField label="Verification" name="verification" defaultValue={current} options={options(VERIFICATION)} />
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Update verification</SubmitButton></div>
    </form>
  );
}

export function NoteForm({ target, targetId, returnPath }: { target: string; targetId: string; returnPath: string }) {
  const [state, action] = useActionState(addNoteAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Add a note">
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="returnPath" value={returnPath} />
      <TextAreaField label="Note" name="body" defaultValue={val(state, "body")} error={err(state, "body")} maxLength={20000} />
      <SelectField label="Visible to" name="visibility" defaultValue={val(state, "visibility", "private")} options={[{ value: "private", label: "Only me (private)" }, { value: "shared", label: "All founders (shared)" }]} />
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Add note</SubmitButton></div>
    </form>
  );
}

export function NoteEditForm({ note, returnPath }: { note: { id: string; version: number; body: string; visibility: string }; returnPath: string }) {
  const [state, action] = useActionState(updateNoteAction, initial);
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Edit note">
      <input type="hidden" name="id" value={note.id} />
      <input type="hidden" name="version" value={note.version} />
      <input type="hidden" name="returnPath" value={returnPath} />
      <TextAreaField label="Note" name="body" defaultValue={val(state, "body", note.body)} error={err(state, "body")} maxLength={20000} />
      <SelectField label="Visible to" name="visibility" defaultValue={val(state, "visibility", note.visibility)} options={[{ value: "private", label: "Only me (private)" }, { value: "shared", label: "All founders (shared)" }]} />
      <FormFeedback state={state} />
      <div><SubmitButton variant="secondary">Save note</SubmitButton></div>
    </form>
  );
}

/** Asks the server for a one-object upload URL, sends the file straight to private storage, then has the server verify it. */
export function AttachmentUploader({ sourceId, accept, maxBytes }: { sourceId: string; accept: string; maxBytes: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (form.elements.namedItem("file") as HTMLInputElement).files?.[0];
    if (!file) return setMessage({ tone: "danger", text: "Choose a file first." });
    if (file.size > maxBytes) return setMessage({ tone: "danger", text: "Files can be at most 10 MB." });
    setBusy(true);
    setMessage(null);
    try {
      const ticket = await requestUploadAction({ sourceId, fileName: file.name, size: file.size });
      if ("error" in ticket) return setMessage({ tone: "danger", text: ticket.error });
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", new Blob([file], { type: ticket.mediaType }), file.name);
      const put = await fetch(ticket.uploadUrl, { method: "PUT", body, headers: { "x-upsert": "false" } }).catch(() => null);
      if (!put?.ok) return setMessage({ tone: "danger", text: "The file could not be uploaded. Check your connection and try again." });
      const done = await completeUploadAction({ attachmentId: ticket.attachmentId, sourceId });
      if ("error" in done) return setMessage({ tone: "danger", text: done.error });
      form.reset();
      setMessage({ tone: "success", text: done.ok });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" aria-label="Attach a file">
      <label className="flex flex-col gap-1 text-sm font-medium text-fg">
        File
        <input name="file" type="file" accept={accept} required className="text-sm" aria-describedby="file-hint" />
      </label>
      <p id="file-hint" className="text-xs text-fg-muted">PDF, PNG, JPEG, WebP, text, CSV, Word or Excel; up to 10 MB. Stored privately; synthetic files only until the release gate passes.</p>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <div><button type="submit" className={buttonClass("secondary")} disabled={busy} aria-busy={busy}>{busy ? "Uploading…" : "Upload file"}</button></div>
    </form>
  );
}
