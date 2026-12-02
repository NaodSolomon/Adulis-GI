import Link from "next/link";
import { archiveRecordAction } from "@/app/(protected)/directory-actions";
import { buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/feedback";
import { label, toneForStatus } from "@/lib/labels";

const control = "rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg";

/** GET filter form shared by directory list pages (search, type, archive scope). */
export function DirectoryFilters({ q, type, archived, types, typeLabel, ariaLabel }: { q: string; type: string; archived: string; types: readonly string[]; typeLabel: string; ariaLabel: string }) {
  return (
    <form method="get" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-3" aria-label={ariaLabel}>
      <label className="flex flex-col gap-1 text-sm font-medium text-fg">Search<input name="q" defaultValue={q} className={control} /></label>
      <label className="flex flex-col gap-1 text-sm font-medium text-fg">{typeLabel}
        <select name="type" defaultValue={type} className={control}>
          <option value="">All</option>
          {types.map((t) => <option key={t} value={t}>{label(t)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-fg">Records
        <select name="archived" defaultValue={archived} className={control}>
          <option value="">Active</option>
          <option value="1">Archived</option>
        </select>
      </label>
      <div className="sm:col-span-3"><button type="submit" className={buttonClass("secondary")}>Apply filters</button></div>
    </form>
  );
}

export function Pagination({ page, total, pageSize, href }: { page: number; total: number; pageSize: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
      {page > 1 && <Link className={buttonClass("secondary")} href={href(page - 1)}>Previous</Link>}
      <span>Page {page} of {pages}</span>
      {page < pages && <Link className={buttonClass("secondary")} href={href(page + 1)}>Next</Link>}
    </nav>
  );
}

export function ArchiveControl({ entity, id, version, archived, noun }: { entity: "organization" | "investor" | "startup" | "report" | "source"; id: string; version: number; archived: boolean; noun: string }) {
  return (
    <ConfirmDialog
      triggerLabel={archived ? "Restore" : "Archive"}
      title={archived ? `Restore this ${noun}?` : `Archive this ${noun}?`}
      description={archived ? "It returns to the active directory." : "It leaves the active directory. Nothing is deleted; history and links are kept."}
      confirmLabel={archived ? "Restore" : "Archive"}
      tone={archived ? "primary" : "danger"}
      action={archiveRecordAction}
      hiddenFields={{ entity, id, version: String(version), archived: String(!archived) }}
    />
  );
}

export function EvidenceList({ evidence }: { evidence: Record<string, unknown>[] }) {
  if (evidence.length === 0) return <p className="text-fg-muted">No sources attached.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {evidence.map((e) => (
        <li key={String(e.id)}>
          {e.source_id ? <Link className="font-medium underline-offset-2 hover:underline" href={`/sources/${String(e.source_id)}`}>{String(e.title)}</Link> : <span className="font-medium">{String(e.title)}</span>}{" "}
          {e.url ? <a className="break-all underline" href={String(e.url)} rel="noopener noreferrer nofollow" target="_blank">{String(e.url)}</a> : <span className="text-fg-muted">(pasted text)</span>}
          {e.excerpt ? <blockquote className="mt-1 border-l-2 border-line pl-2 text-fg-muted">{String(e.excerpt)}</blockquote> : null}
          <span className="ml-1"><StatusBadge tone={toneForStatus[String(e.verification)] ?? "neutral"}>{label(String(e.verification))}</StatusBadge></span>
        </li>
      ))}
    </ul>
  );
}

export const money = (v: unknown) => (v === null || v === undefined ? null : Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 }));
export function range(min: unknown, max: unknown, currency: unknown): string | null {
  if (min === null && max === null) return null;
  const c = String(currency ?? "");
  if (min !== null && max !== null) return `${money(min)}–${money(max)} ${c}`;
  return min !== null ? `From ${money(min)} ${c}` : `Up to ${money(max)} ${c}`;
}

/** A `date` column as YYYY-MM-DD (postgres.js parses dates as UTC midnight). */
export const isoDate = (v: unknown): string | null => (v === null || v === undefined ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Shows only the part of a date that is actually known. */
export function partialDate(v: unknown, precision: unknown): string {
  const d = isoDate(v);
  if (!d || precision === "unknown") return "Date unknown";
  if (precision === "year") return d.slice(0, 4);
  if (precision === "month") return `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
  return d;
}
