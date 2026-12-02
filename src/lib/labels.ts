// Human-readable labels for stored enum values (English UI). Unknown always reads as "Unknown", never blank.
const words = (v: string) => v.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const OVERRIDES: Record<string, string> = {
  in_person: "In person",
  not_required: "Not required",
  partially_verified: "Partially verified",
  conditionally_eligible: "Conditionally eligible",
  future_eligible: "Eligible in future",
  safe: "SAFE",
  equity_investment: "Equity investment",
  technology_credits: "Technology credits",
  up_to: "Up to",
  internal_deadline: "Internal deadline",
  program_start: "Programme start",
  program_end: "Programme end",
  one_time: "One-time",
  program_location: "Programme location",
};

export function label(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "Unknown";
  return OVERRIDES[value] ?? words(value);
}

export function options(values: readonly string[]): { value: string; label: string }[] {
  return values.map((v) => ({ value: v, label: label(v) }));
}

export const toneForStatus: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  open: "success",
  rolling: "info",
  upcoming: "info",
  closed: "neutral",
  cancelled: "danger",
  unknown: "neutral",
  verified: "success",
  partially_verified: "info",
  unverified: "warning",
  disputed: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
  none: "neutral",
  eligible: "success",
  conditionally_eligible: "warning",
  ineligible: "danger",
  future_eligible: "info",
};
