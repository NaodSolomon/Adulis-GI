// Shared data-layer helpers. Every business write runs in a transaction that records the acting founder
// (`agi.account_id`) for row-level security and audit, and uses optimistic concurrency on versioned records.
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";

export type Tx = TransactionSql;

/** Runs `fn` in a transaction scoped to the acting founder (RLS for personal data; audit attribution). */
export function withFounder<T>(sql: Sql, accountId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`select set_config('agi.account_id', ${accountId}, true)`;
    return fn(tx);
  }) as Promise<T>;
}

export class ConflictError extends Error {
  constructor() {
    super("This record was changed by someone else. Reload to see the latest version, then reapply your edit.");
    this.name = "ConflictError";
  }
}

export class NotFoundError extends Error {
  constructor() {
    super("Record not found.");
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(readonly fieldErrors: Record<string, string>) {
    super("Please correct the highlighted fields.");
    this.name = "ValidationError";
  }
}

/** Parses with zod and converts issues into field errors (first message per field). */
export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (r.success) return r.data;
  const fieldErrors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  throw new ValidationError(fieldErrors);
}

// ---- Reusable field schemas (empty strings from forms become NULL = unknown) ----
/** Absent, null or blank input means "unknown" (NULL). */
export const emptyToNull = (v: unknown) => (v === undefined || v === null ? null : typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v);

export const optionalText = (max = 5000) => z.preprocess(emptyToNull, z.string().max(max, `Use at most ${max} characters.`).nullable());
export const requiredText = (max = 300) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().min(1, "Required.").max(max, `Use at most ${max} characters.`));
export const optionalUrl = z.preprocess(
  emptyToNull,
  z.url({ protocol: /^https?$/, message: "Enter a full web address starting with https:// or http://." }).max(2000).nullable(),
);
export const optionalDate = z.preprocess(emptyToNull, z.iso.date({ message: "Use a valid date (YYYY-MM-DD)." }).nullable());
export const optionalMoney = z.preprocess(
  emptyToNull,
  z.string().regex(/^\d{1,16}(\.\d{1,2})?$/, "Use a positive amount with up to 2 decimals.").nullable(),
);
export const optionalPercent = z.preprocess(
  emptyToNull,
  z.string().regex(/^(100(\.0{1,4})?|\d{1,2}(\.\d{1,4})?)$/, "Use a percentage between 0 and 100.").nullable(),
);
export const optionalCurrency = z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() || null : (v ?? null)), z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. USD.").nullable());
export const optionalCountry = z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() || null : (v ?? null)), z.string().regex(/^[A-Z]{2}$/, "Use a 2-letter country code, e.g. ET.").nullable());
export const uuid = z.uuid("Invalid reference.");
export const version = z.coerce.number().int().min(1);
export const tristate = z.preprocess((v) => (v === "yes" ? true : v === "no" ? false : null), z.boolean().nullable());

/** Valid IANA timezone (as known to the runtime). */
export const timezone = z.string().refine((tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "Unknown timezone.");

/** Applies an optimistic update; throws ConflictError if the version moved on. */
export async function assertUpdated(result: { count: number }): Promise<void> {
  if (result.count !== 1) throw new ConflictError();
}
