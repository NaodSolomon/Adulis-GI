"use server";
// Opportunity Server Actions: origin check, server-side founder authorization on every call, validated input.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import {
  addChild, addCycle, assessOpportunity, createOpportunity, quickCapture, removeChild, setArchived, setWatched, updateOpportunity,
} from "@/server/data/opportunities";
import { getSql, isSameOrigin, requireFounderPage } from "@/server/auth/runtime";

export interface ActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  ok?: string;
}

function formValues(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

function toInput(form: FormData): Record<string, unknown> {
  const input: Record<string, unknown> = formValues(form);
  input.categories = form.getAll("categories").filter((v) => typeof v === "string");
  return input;
}

async function guard(): Promise<{ accountId: string; sql: NonNullable<ReturnType<typeof getSql>> } | { fail: ActionState }> {
  if (!(await isSameOrigin())) return { fail: { error: "The request could not be verified. Reload the page and try again." } };
  const { accountId } = await requireFounderPage("full", "/opportunities");
  const sql = getSql();
  if (!sql) return { fail: { error: "The service is temporarily unavailable." } };
  return { accountId, sql };
}

function failure(error: unknown, form: FormData): ActionState {
  const values = { ...formValues(form), categories: form.getAll("categories").filter((v) => typeof v === "string").join(",") };
  if (error instanceof ValidationError) return { error: error.message, fieldErrors: error.fieldErrors, values };
  if (error instanceof ConflictError) return { error: error.message, values };
  if (error instanceof NotFoundError) return { error: "This record no longer exists.", values };
  console.error("opportunity action failed", (error as Error).name);
  return { error: "The change could not be saved. Please try again.", values };
}

export async function quickCaptureAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail;
  let cycleId: string;
  try {
    ({ cycleId } = await quickCapture(g.sql, g.accountId, toInput(form)));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath("/opportunities");
  redirect(`/opportunities/${cycleId}?captured=1`);
}

export async function createOpportunityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail;
  let cycleId: string;
  try {
    ({ cycleId } = await createOpportunity(g.sql, g.accountId, toInput(form)));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath("/opportunities");
  redirect(`/opportunities/${cycleId}`);
}

export async function updateOpportunityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail;
  const input = toInput(form);
  try {
    await updateOpportunity(g.sql, g.accountId, input);
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath("/opportunities");
  redirect(`/opportunities/${String(input.cycleId)}?saved=1`);
}

export async function addCycleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail;
  let cycleId: string;
  try {
    ({ cycleId } = await addCycle(g.sql, g.accountId, toInput(form)));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath("/opportunities");
  redirect(`/opportunities/${cycleId}`);
}

export async function archiveAction(form: FormData): Promise<void> {
  const g = await guard();
  if ("fail" in g) throw new Error(g.fail.error);
  const cycleId = String(form.get("cycleId") ?? "");
  try {
    await setArchived(g.sql, g.accountId, { cycleId, cycleVersion: form.get("cycleVersion"), archived: form.get("archived") === "true" });
  } catch (e) {
    if (!(e instanceof ConflictError)) throw e;
    redirect(`/opportunities/${cycleId}?conflict=1`);
  }
  revalidatePath("/opportunities");
  redirect(`/opportunities/${cycleId}`);
}

type ChildKind = "benefit" | "term" | "eligibility" | "geography" | "event" | "source";
const CHILD_KINDS: ChildKind[] = ["benefit", "term", "eligibility", "geography", "event", "source"];

export async function addChildAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail;
  const kind = String(form.get("kind")) as ChildKind;
  if (!CHILD_KINDS.includes(kind)) return { error: "Unknown record type." };
  const input = toInput(form);
  // The child type travels as `kind`; the record's own type field is named per form to avoid the clash.
  if (kind === "benefit") input.kind = input.benefitKind;
  if (kind === "event") input.kind = input.eventKind;
  try {
    await addChild(g.sql, g.accountId, kind, input);
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`/opportunities/${String(form.get("cycleId"))}`);
  return { ok: "Added." };
}

export async function removeChildAction(form: FormData): Promise<void> {
  const g = await guard();
  if ("fail" in g) throw new Error(g.fail.error);
  const kind = String(form.get("kind"));
  if (kind !== "benefit" && kind !== "term" && kind !== "eligibility" && kind !== "geography") throw new Error("Unknown record type.");
  const cycleId = String(form.get("cycleId") ?? "");
  await removeChild(g.sql, g.accountId, kind, { cycleId, id: form.get("id") });
  revalidatePath(`/opportunities/${cycleId}`);
}

export async function assessOpportunityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail;
  try {
    await assessOpportunity(g.sql, g.accountId, { ...formValues(form), eligibleStages: form.getAll("eligibleStages").filter((v) => typeof v === "string") });
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`/opportunities/${String(form.get("cycleId"))}`);
  return { ok: "Assessment saved." };
}

export async function setWatchedAction(form: FormData): Promise<void> {
  const g = await guard();
  if ("fail" in g) throw new Error(g.fail.error);
  await setWatched(g.sql, g.accountId, formValues(form));
  revalidatePath(`/opportunities/${String(form.get("cycleId"))}`);
  revalidatePath("/watchlist");
}
