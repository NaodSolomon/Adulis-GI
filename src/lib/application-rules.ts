// Manual application lifecycle rules (AGI-L1-007). A shortlisted or prepared application is never a submission:
// statuses that imply submission require an explicit submission record first.

export const APPLICATION_STATUSES = ["shortlisted", "preparing", "ready", "submitted", "interview", "accepted", "rejected", "withdrawn", "declined"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const PRE_SUBMISSION: readonly ApplicationStatus[] = ["shortlisted", "preparing", "ready"];
/** Statuses that only make sense after Adulis actually submitted. */
export const REQUIRES_SUBMISSION: readonly ApplicationStatus[] = ["submitted", "interview", "accepted", "rejected", "declined"];
export const FINAL: readonly ApplicationStatus[] = ["rejected", "withdrawn", "declined"];

const NEXT: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  shortlisted: ["preparing", "ready", "withdrawn"],
  preparing: ["shortlisted", "ready", "withdrawn"],
  ready: ["preparing", "withdrawn"],
  submitted: ["interview", "accepted", "rejected", "withdrawn"],
  interview: ["accepted", "rejected", "withdrawn"],
  accepted: ["declined", "withdrawn"],
  rejected: [],
  withdrawn: [],
  declined: [],
};

/** Why a status change is refused, or null when it is allowed. "submitted" is set only by recording a submission. */
export function transitionError(from: ApplicationStatus, to: ApplicationStatus, hasSubmission: boolean): string | null {
  if (from === to) return "The application already has this status.";
  if (to === "submitted") return "Record the submission (date and reference) to mark the application as submitted.";
  if (!NEXT[from].includes(to)) return FINAL.includes(from) ? "This application is closed; its history is kept." : `An application can't move from ${from} to ${to}.`;
  if (REQUIRES_SUBMISSION.includes(to) && !hasSubmission) return "This status needs a recorded submission first.";
  return null;
}

/** A submission can be recorded only before an outcome is known. */
export function canRecordSubmission(status: ApplicationStatus): boolean {
  return PRE_SUBMISSION.includes(status) || status === "submitted";
}

/** Statuses the UI offers next (submission itself is recorded separately). */
export function allowedNext(from: ApplicationStatus, hasSubmission: boolean): ApplicationStatus[] {
  return APPLICATION_STATUSES.filter((to) => transitionError(from, to, hasSubmission) === null);
}

export const statusTone: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  shortlisted: "neutral", preparing: "info", ready: "info", submitted: "warning", interview: "warning", accepted: "success", rejected: "danger", withdrawn: "neutral", declined: "neutral",
};
