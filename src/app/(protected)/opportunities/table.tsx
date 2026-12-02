// Shared opportunity filters and results table (library and watchlist). Server components; GET forms only.
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { label, toneForStatus } from "@/lib/labels";
import type { Sql } from "postgres";
import { ValidationError } from "@/server/data/common";
import {
  APPLICATION_STATUSES, listOpportunities, ATTENDANCE, BENEFIT_KINDS, DEADLINE_FILTERS, ELIGIBILITY, EQUITY_FILTERS, PRIORITIES, STAGE_TARGETS, STATUSES, VERIFICATIONS,
  type OpportunityRow,
} from "@/server/data/opportunities";

export type FilterValues = Record<string, string>;

/** Runs the filtered list; invalid filter input becomes messages for the page instead of an error screen. */
export async function listWithFeedback(sql: Sql, input: Record<string, string>, actor: string) {
  try {
    return { result: await listOpportunities(sql, input, actor), invalid: [] as string[] };
  } catch (e) {
    if (!(e instanceof ValidationError)) throw e;
    return { result: { rows: [], total: 0, page: 1 }, invalid: Object.values(e.fieldErrors) };
  }
}
export const FILTER_KEYS = [
  "q", "category", "status", "archived", "country", "stage", "fundingType", "minAmount", "currency", "equity", "maxEquity", "deadline", "eligibility",
  "verification", "priority", "attendance", "application",
] as const;
const ADVANCED = FILTER_KEYS.slice(4);

export function readFilters(params: Record<string, string | string[] | undefined>): FilterValues {
  const out: FilterValues = {};
  for (const k of FILTER_KEYS) {
    const v = params[k];
    out[k] = ((Array.isArray(v) ? v[0] : v) ?? "").slice(0, 200);
  }
  out.page = (Array.isArray(params.page) ? params.page[0] : params.page) || "1";
  return out;
}

const control = "rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg";
const DEADLINE_LABELS: Record<string, string> = { "7": "Within 7 days", "30": "Within 30 days", "90": "Within 90 days", none: "No dated upcoming deadline" };
const EQUITY_LABELS: Record<string, string> = { takes_equity: "Takes equity", no_equity: "No equity", unknown: "Not known" };

function Select({ name, text, value, values, any, labels }: { name: string; text: string; value: string; values: readonly string[]; any: string; labels?: Record<string, string> }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-fg">{text}
      <select name={name} defaultValue={value} className={control}>
        <option value="">{any}</option>
        {values.map((v) => <option key={v} value={v}>{labels?.[v] ?? label(v)}</option>)}
      </select>
    </label>
  );
}

function Input({ name, text, value, ...rest }: { name: string; text: string; value: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex flex-col gap-1 text-sm font-medium text-fg">{text}<input name={name} defaultValue={value} className={control} {...rest} /></label>;
}

export function OpportunityFilters({ f, categories, ariaLabel }: { f: FilterValues; categories: { code: string; name: string }[]; ariaLabel: string }) {
  const advancedOpen = ADVANCED.some((k) => f[k]);
  return (
    <form method="get" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4" aria-label={ariaLabel}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Input name="q" text="Search" value={f.q!} type="search" />
        <label className="flex flex-col gap-1 text-sm font-medium text-fg">Category
          <select name="category" defaultValue={f.category} className={control}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <Select name="status" text="Status" value={f.status!} values={STATUSES} any="Any status" />
        <label className="flex flex-col gap-1 text-sm font-medium text-fg">Records
          <select name="archived" defaultValue={f.archived} className={control}>
            <option value="">Active</option>
            <option value="1">Archived</option>
          </select>
        </label>
      </div>
      <details open={advancedOpen}>
        <summary className="cursor-pointer text-sm font-medium">More filters</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input name="country" text="Country (applicants)" value={f.country!} maxLength={2} placeholder="ET" />
          <Select name="stage" text="Startup stage" value={f.stage!} values={STAGE_TARGETS} any="Any stage" />
          <Select name="fundingType" text="Funding type" value={f.fundingType!} values={BENEFIT_KINDS} any="Any type" />
          <Select name="deadline" text="Deadline" value={f.deadline!} values={DEADLINE_FILTERS} any="Any deadline" labels={DEADLINE_LABELS} />
          <Input name="minAmount" text="Minimum amount" value={f.minAmount!} inputMode="decimal" />
          <Input name="currency" text="Amount currency" value={f.currency!} maxLength={3} placeholder="USD" />
          <Select name="equity" text="Equity" value={f.equity!} values={EQUITY_FILTERS} any="Any" labels={EQUITY_LABELS} />
          <Input name="maxEquity" text="Maximum equity (%)" value={f.maxEquity!} inputMode="decimal" />
          <Select name="eligibility" text="Adulis eligibility" value={f.eligibility!} values={ELIGIBILITY} any="Any eligibility" />
          <Select name="verification" text="Verification" value={f.verification!} values={VERIFICATIONS} any="Any verification" />
          <Select name="priority" text="Priority" value={f.priority!} values={PRIORITIES} any="Any priority" />
          <Select name="attendance" text="Attendance" value={f.attendance!} values={ATTENDANCE} any="Any attendance" />
          <Select name="application" text="Application status" value={f.application!} values={[...APPLICATION_STATUSES, "none"]} any="Any" labels={{ none: "No application" }} />
        </div>
        <p className="mt-2 text-xs text-fg-muted">Filters match only what is recorded: an unknown stage, amount, equity or eligibility never matches a specific value.</p>
      </details>
      <div><button type="submit" className={buttonClass("secondary")}>Apply filters</button></div>
    </form>
  );
}

export function OpportunityTable({ rows, categories, emptyTitle, emptyText }: { rows: OpportunityRow[]; categories: { code: string; name: string }[]; emptyTitle: string; emptyText: string }) {
  const catName = new Map(categories.map((c) => [c.code, c.name]));
  return (
    <DataTable<OpportunityRow>
      caption="Opportunities"
      rows={rows}
      rowKey={(r) => r.cycle_id}
      empty={<EmptyState title={emptyTitle}>{emptyText}</EmptyState>}
      columns={[
        { key: "name", header: "Opportunity", render: (r) => (
          <div className="flex flex-col gap-1">
            <Link href={`/opportunities/${r.cycle_id}`} className="font-medium text-fg underline-offset-2 hover:underline">{r.master_name}</Link>
            <span className="text-xs text-fg-muted">{r.cycle_label}{r.organizer ? ` · ${r.organizer}` : ""}</span>
            <span className="flex flex-wrap gap-1">
              {r.needs_research && <StatusBadge tone="warning">Needs research</StatusBadge>}
              {r.watched && <StatusBadge tone="info">On my watchlist</StatusBadge>}
            </span>
          </div>
        ) },
        { key: "categories", header: "Categories", hideOnMobile: true, render: (r) => r.categories.length ? r.categories.map((c) => catName.get(c) ?? c).join(", ") : <span className="text-fg-muted">Not set</span> },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={toneForStatus[r.status] ?? "neutral"}>{label(r.status)}</StatusBadge> },
        { key: "eligibility", header: "Eligibility", hideOnMobile: true, render: (r) => <StatusBadge tone={toneForStatus[r.eligibility] ?? "neutral"}>{label(r.eligibility)}</StatusBadge> },
        { key: "deadline", header: "Next deadline", hideOnMobile: true, render: (r) => r.next_deadline ?? <span className="text-fg-muted">Unknown</span> },
        { key: "priority", header: "Priority", hideOnMobile: true, render: (r) => <StatusBadge tone={toneForStatus[r.priority] ?? "neutral"}>{label(r.priority)}</StatusBadge> },
      ]}
    />
  );
}
