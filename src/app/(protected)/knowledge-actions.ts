"use server";
// Sources, notes and attachments Server Actions (AGI-L1-005). Origin check and founder authorization on every call.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import { addNote, archiveNote, isNoteTarget, updateNote } from "@/server/data/notes";
import {
  addSourceRevision, completeUpload, createSource, removeAttachment, requestUpload, setEvidenceVerification, setSourceVerification, updateSource,
  type UploadTicket,
} from "@/server/data/sources";
import { getObjectStore, getSql, isSameOrigin, requireFounderPage } from "@/server/auth/runtime";

const values = (form: FormData) => {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
};

async function guard(path: string) {
  if (!(await isSameOrigin())) return { fail: { error: "The request could not be verified. Reload the page and try again." } as ActionState };
  const { accountId } = await requireFounderPage("full", path);
  const sql = getSql();
  if (!sql) return { fail: { error: "The service is temporarily unavailable." } as ActionState };
  return { accountId, sql };
}

function failure(error: unknown, form?: FormData): ActionState {
  const v = form ? values(form) : undefined;
  if (error instanceof ValidationError) return { error: error.message, fieldErrors: error.fieldErrors, values: v };
  if (error instanceof ConflictError) return { error: error.message, values: v };
  if (error instanceof NotFoundError) return { error: "This record no longer exists or isn't yours to change.", values: v };
  console.error("knowledge action failed", (error as Error).name);
  return { error: "The change could not be saved. Please try again.", values: v };
}

/** Only revalidate in-app paths the form claims to be on. */
const safePath = (p: unknown) => {
  const s = String(p ?? "");
  return /^\/[A-Za-z0-9/_-]{0,200}$/.test(s) ? s : "/dashboard";
};

export async function saveSourceAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard("/sources");
  if ("fail" in g) return g.fail!;
  const input = values(form);
  let id = input.id;
  try {
    if (id) await updateSource(g.sql, g.accountId, input);
    else ({ id } = await createSource(g.sql, g.accountId, input));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath("/sources");
  redirect(`/sources/${id}?saved=1`);
}

export async function addSourceRevisionAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard("/sources");
  if ("fail" in g) return g.fail!;
  try {
    await addSourceRevision(g.sql, g.accountId, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`/sources/${String(form.get("sourceId"))}`);
  return { ok: "Revision recorded." };
}

export async function setSourceVerificationAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard("/sources");
  if ("fail" in g) return g.fail!;
  try {
    await setSourceVerification(g.sql, g.accountId, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`/sources/${String(form.get("id"))}`);
  return { ok: "Verification updated." };
}

export async function setEvidenceVerificationAction(form: FormData): Promise<void> {
  const g = await guard("/sources");
  if ("fail" in g) throw new Error(g.fail!.error);
  const { sourceId } = await setEvidenceVerification(g.sql, g.accountId, values(form));
  revalidatePath(`/sources/${sourceId}`);
}

export async function addNoteAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const path = safePath(form.get("returnPath"));
  const g = await guard(path);
  if ("fail" in g) return g.fail!;
  const target = String(form.get("target"));
  if (!isNoteTarget(target)) return { error: "Unknown record type." };
  try {
    await addNote(g.sql, g.accountId, target, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(path);
  return { ok: "Note added." };
}

export async function updateNoteAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const path = safePath(form.get("returnPath"));
  const g = await guard(path);
  if ("fail" in g) return g.fail!;
  try {
    await updateNote(g.sql, g.accountId, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(path);
  return { ok: "Note saved." };
}

export async function archiveNoteAction(form: FormData): Promise<void> {
  const path = safePath(form.get("returnPath"));
  const g = await guard(path);
  if ("fail" in g) throw new Error(g.fail!.error);
  await archiveNote(g.sql, g.accountId, values(form));
  revalidatePath(path);
}

// Upload: the browser asks for a ticket, sends the file straight to storage, then asks the server to verify it.
export async function requestUploadAction(input: { sourceId: string; fileName: string; size: number }): Promise<UploadTicket | { error: string }> {
  const g = await guard("/sources");
  if ("fail" in g) return { error: g.fail!.error! };
  const store = getObjectStore();
  if (!store) return { error: "The service is temporarily unavailable." };
  try {
    return await requestUpload(g.sql, store, g.accountId, input);
  } catch (e) {
    const f = failure(e);
    return { error: f.fieldErrors?.file ?? f.error ?? "The upload could not start." };
  }
}

export async function completeUploadAction(input: { attachmentId: string; sourceId: string }): Promise<{ ok: string } | { error: string }> {
  const g = await guard("/sources");
  if ("fail" in g) return { error: g.fail!.error! };
  const store = getObjectStore();
  if (!store) return { error: "The service is temporarily unavailable." };
  try {
    const r = await completeUpload(g.sql, store, g.accountId, { attachmentId: input.attachmentId });
    if (/^[0-9a-f-]{36}$/.test(String(input.sourceId))) revalidatePath(`/sources/${input.sourceId}`);
    return r.status === "available" ? { ok: "File attached." } : { error: `File rejected: ${r.reason}` };
  } catch (e) {
    const f = failure(e);
    return { error: f.fieldErrors?.file ?? f.error ?? "The upload could not be completed." };
  }
}

export async function removeAttachmentAction(form: FormData): Promise<void> {
  const g = await guard("/sources");
  if ("fail" in g) throw new Error(g.fail!.error);
  const store = getObjectStore();
  if (!store) throw new Error("The service is temporarily unavailable.");
  const { sourceId } = await removeAttachment(g.sql, store, g.accountId, values(form));
  revalidatePath(`/sources/${sourceId}`);
}
