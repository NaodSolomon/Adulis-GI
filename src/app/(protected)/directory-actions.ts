"use server";
// Directory Server Actions (organizations, investors; startups and reports in AGI-L1-004). Origin check, server-side
// founder authorization on every call, validated input.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { ConflictError, NotFoundError, ValidationError } from "@/server/data/common";
import {
  addInvestorDetail, attachEvidence, createInvestor, createOrganization, removeInvestorDetail, setRecordArchived, updateInvestor,
  updateOrganization, type Archivable, type EvidenceTarget,
} from "@/server/data/directories";
import { addStartupDetail, addStatistic, newReportRevision, removeStartupDetail, saveReport, saveStartup } from "@/server/data/market";
import { getSql, isSameOrigin, requireFounderPage } from "@/server/auth/runtime";

const values = (form: FormData) => {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
};

async function guard(path: string): Promise<{ accountId: string; sql: NonNullable<ReturnType<typeof getSql>> } | { fail: ActionState }> {
  if (!(await isSameOrigin())) return { fail: { error: "The request could not be verified. Reload the page and try again." } };
  const { accountId } = await requireFounderPage("full", path);
  const sql = getSql();
  if (!sql) return { fail: { error: "The service is temporarily unavailable." } };
  return { accountId, sql };
}

function failure(error: unknown, form: FormData): ActionState {
  if (error instanceof ValidationError) return { error: error.message, fieldErrors: error.fieldErrors, values: values(form) };
  if (error instanceof ConflictError) return { error: error.message, values: values(form) };
  if (error instanceof NotFoundError) return { error: "This record no longer exists.", values: values(form) };
  console.error("directory action failed", (error as Error).name);
  return { error: "The change could not be saved. Please try again.", values: values(form) };
}

const BASE = { organization: "/organizations", investor: "/investors", startup: "/startups", report: "/funding-reports", source: "/sources" } as const;

export async function saveOrganizationAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.organization);
  if ("fail" in g) return g.fail;
  const input = values(form);
  let id = input.id;
  try {
    if (id) await updateOrganization(g.sql, g.accountId, input);
    else ({ id } = await createOrganization(g.sql, g.accountId, input));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(BASE.organization);
  redirect(`${BASE.organization}/${id}?saved=1`);
}

export async function saveInvestorAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.investor);
  if ("fail" in g) return g.fail;
  const input = values(form);
  let id = input.id;
  try {
    if (id) await updateInvestor(g.sql, g.accountId, input);
    else ({ id } = await createInvestor(g.sql, g.accountId, input));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(BASE.investor);
  redirect(`${BASE.investor}/${id}?saved=1`);
}

export async function addInvestorDetailAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.investor);
  if ("fail" in g) return g.fail;
  const kind = String(form.get("detail"));
  if (kind !== "preference" && kind !== "contact" && kind !== "assessment") return { error: "Unknown detail type." };
  try {
    await addInvestorDetail(g.sql, g.accountId, kind, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`${BASE.investor}/${String(form.get("investorId"))}`);
  return { ok: "Added." };
}

export async function removeInvestorDetailAction(form: FormData): Promise<void> {
  const g = await guard(BASE.investor);
  if ("fail" in g) throw new Error(g.fail.error);
  const kind = String(form.get("detail"));
  if (kind !== "preference" && kind !== "contact") throw new Error("Unknown detail type.");
  await removeInvestorDetail(g.sql, g.accountId, kind, values(form));
  revalidatePath(`${BASE.investor}/${String(form.get("investorId"))}`);
}

const ENTITY_KINDS: Archivable[] = ["organization", "investor", "startup", "report", "source"];

export async function archiveRecordAction(form: FormData): Promise<void> {
  const entity = String(form.get("entity")) as Archivable;
  if (!ENTITY_KINDS.includes(entity)) throw new Error("Unknown record type.");
  const g = await guard(BASE[entity]);
  if ("fail" in g) throw new Error(g.fail.error);
  const id = String(form.get("id") ?? "");
  try {
    await setRecordArchived(g.sql, g.accountId, entity, { id, version: form.get("version"), archived: form.get("archived") === "true" });
  } catch (e) {
    if (!(e instanceof ConflictError)) throw e;
    redirect(`${BASE[entity]}/${id}?conflict=1`);
  }
  revalidatePath(BASE[entity]);
  redirect(`${BASE[entity]}/${id}`);
}

const EVIDENCE_KINDS: EvidenceTarget[] = ["organization", "investor", "startup", "report", "transaction"];

export async function attachEvidenceAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const target = String(form.get("target")) as EvidenceTarget;
  if (!EVIDENCE_KINDS.includes(target)) return { error: "Unknown record type." };
  const g = await guard("/dashboard");
  if ("fail" in g) return g.fail;
  try {
    await attachEvidence(g.sql, g.accountId, target, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(String(form.get("returnPath") ?? "/dashboard").replace(/[^A-Za-z0-9/_-]/g, ""));
  return { ok: "Source attached." };
}

export async function saveStartupAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.startup);
  if ("fail" in g) return g.fail;
  let id: string;
  try {
    ({ id } = await saveStartup(g.sql, g.accountId, values(form)));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(BASE.startup);
  redirect(`${BASE.startup}/${id}?saved=1`);
}

const STARTUP_DETAILS = ["event", "participation", "transaction", "participant"] as const;

export async function addStartupDetailAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.startup);
  if ("fail" in g) return g.fail;
  const kind = String(form.get("detail")) as (typeof STARTUP_DETAILS)[number];
  if (!STARTUP_DETAILS.includes(kind)) return { error: "Unknown detail type." };
  const input: Record<string, unknown> = values(form);
  if (kind === "event") input.kind = input.eventKind;
  try {
    await addStartupDetail(g.sql, g.accountId, kind, input);
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`${BASE.startup}/${String(form.get("startupId"))}`);
  return { ok: "Added." };
}

export async function removeStartupDetailAction(form: FormData): Promise<void> {
  const g = await guard(BASE.startup);
  if ("fail" in g) throw new Error(g.fail.error);
  const kind = String(form.get("detail"));
  if (kind !== "event" && kind !== "participation" && kind !== "participant") throw new Error("Unknown detail type.");
  await removeStartupDetail(g.sql, g.accountId, kind, values(form));
  revalidatePath(`${BASE.startup}/${String(form.get("startupId"))}`);
}

export async function saveReportAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.report);
  if ("fail" in g) return g.fail;
  let id: string;
  try {
    ({ id } = await saveReport(g.sql, g.accountId, values(form)));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(BASE.report);
  redirect(`${BASE.report}/${id}?saved=1`);
}

export async function newReportRevisionAction(form: FormData): Promise<void> {
  const g = await guard(BASE.report);
  if ("fail" in g) throw new Error(g.fail.error);
  const old = String(form.get("id") ?? "");
  let id: string;
  try {
    ({ id } = await newReportRevision(g.sql, g.accountId, values(form)));
  } catch (e) {
    if (!(e instanceof ValidationError)) throw e;
    redirect(`${BASE.report}/${old}?conflict=1`);
  }
  revalidatePath(BASE.report);
  redirect(`${BASE.report}/${id}/edit`);
}

export async function addStatisticAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const g = await guard(BASE.report);
  if ("fail" in g) return g.fail;
  try {
    await addStatistic(g.sql, g.accountId, values(form));
  } catch (e) {
    return failure(e, form);
  }
  revalidatePath(`${BASE.report}/${String(form.get("reportId"))}`);
  return { ok: "Statistic added." };
}
