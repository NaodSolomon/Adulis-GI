"use server";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { ConflictError, ValidationError } from "@/server/data/common";
import { saveProfile } from "@/server/data/profile";
import { getSql, isSameOrigin, requireFounderPage } from "@/server/auth/runtime";

export async function saveProfileAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isSameOrigin())) return { error: "The request could not be verified. Reload the page and try again." };
  const { accountId } = await requireFounderPage("full", "/settings/profile");
  const sql = getSql();
  if (!sql) return { error: "The service is temporarily unavailable." };
  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  try {
    const { version } = await saveProfile(sql, accountId, values);
    revalidatePath("/settings/profile");
    return { ok: `Saved as version ${version}.` };
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message, fieldErrors: e.fieldErrors, values };
    if (e instanceof ConflictError) return { error: "Another founder saved the profile first. Reload to see their version, then reapply your changes.", values };
    console.error("profile action failed", (e as Error).name);
    return { error: "The profile could not be saved. Please try again.", values };
  }
}
