"use server";
// Application tracking Server Actions (AGI-L1-007). Origin check, founder authorization, validated input.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { changeApplicationStatus, createApplication, recordSubmission, updateApplication } from "@/server/data/applications";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import { getSql, isSameOrigin, requireFounderPage } from "@/server/auth/runtime";

const values = (form: FormData) => {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
};

async function guard() {
  if (!(await isSameOrigin())) return { fail: { error: "The request could not be verified. Reload the page and try again." } as ActionState };
  const { accountId } = await requireFounderPage("full", "/applications");
  const sql = getSql();
  if (!sql) return { fail: { error: "The service is temporarily unavailable." } as ActionState };
  return { accountId, sql };
}

function failure(e: unknown, form: FormData): ActionState {
  if (e instanceof ValidationError) return { error: e.message, fieldErrors: e.fieldErrors, values: values(form) };
  if (e instanceof ConflictError) return { error: e.message, values: values(form) };
  if (e instanceof NotFoundError) return { error: "This record no longer exists.", values: values(form) };
  console.error("application action failed", (e as Error).name);
  return { error: "The change could not be saved. Please try again.", values: values(form) };
}

export async function createApplicationAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail!;
  let id: string;
  try {
    ({ id } = await createApplication(g.sql, g.accountId, values(form)));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath("/applications");
  redirect(`/applications/${id}?created=1`);
}

async function mutate(form: FormData, fn: (sql: NonNullable<ReturnType<typeof getSql>>, actor: string, input: Record<string, string>) => Promise<void>, ok: string): Promise<ActionState> {
  const g = await guard();
  if ("fail" in g) return g.fail!;
  try {
    await fn(g.sql, g.accountId, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`/applications/${String(form.get("id"))}`);
  revalidatePath("/applications");
  return { ok };
}

export async function updateApplicationAction(_prev: ActionState, form: FormData) {
  return mutate(form, updateApplication, "Saved.");
}
export async function changeStatusAction(_prev: ActionState, form: FormData) {
  return mutate(form, changeApplicationStatus, "Status updated.");
}
export async function recordSubmissionAction(_prev: ActionState, form: FormData) {
  return mutate(form, recordSubmission, "Submission recorded.");
}
