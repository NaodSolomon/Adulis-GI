import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { APPLICATION_STATUSES, statusTone } from "@/lib/application-rules";
import { label } from "@/lib/labels";
import { listApplications, PAGE_SIZE } from "@/server/data/applications";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Applications" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const control = "rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg";

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { accountId } = await requireFounderPage("full", "/applications");
  const p = await searchParams;
  const sql = getSql()!;
  const assigneeParam = one(p.assignee);
  const f = { status: (APPLICATION_STATUSES as readonly string[]).includes(one(p.status)) ? one(p.status) : "", assignee: assigneeParam === "me" ? accountId : "", page: one(p.page) || "1" };
  const result = await listApplications(sql, f);
  return (
    <>
      <PageHeader title="Applications" description="Applications you track by hand. Only an explicitly recorded submission counts as submitted." actions={<Link href="/opportunities" className={buttonClass("secondary")}>Find an opportunity</Link>} />
      <form method="get" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-3" aria-label="Filter applications">
        <label className="flex flex-col gap-1 text-sm font-medium text-fg">Status
          <select name="status" defaultValue={f.status} className={control}>
            <option value="">Any status</option>
            {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-fg">Assigned to
          <select name="assignee" defaultValue={assigneeParam === "me" ? "me" : ""} className={control}>
            <option value="">Anyone</option>
            <option value="me">Me</option>
          </select>
        </label>
        <div className="flex items-end"><button type="submit" className={buttonClass("secondary")}>Apply filters</button></div>
      </form>
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "application" : "applications"}</p>
      <DataTable
        caption="Applications"
        rows={result.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No applications tracked">Open an opportunity and choose “Track an application”.</EmptyState>}
        columns={[
          { key: "programme", header: "Opportunity", render: (r) => <div className="flex flex-col"><Link className="font-medium underline-offset-2 hover:underline" href={`/applications/${r.id}`}>{r.programme}</Link><span className="text-xs text-fg-muted">{r.cycle_label}</span></div> },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={statusTone[r.status] ?? "neutral"}>{label(r.status)}</StatusBadge> },
          { key: "assignee", header: "Assigned", hideOnMobile: true, render: (r) => r.assignee ?? <span className="text-fg-muted">Unassigned</span> },
          { key: "internal", header: "Internal deadline", hideOnMobile: true, render: (r) => r.internal_deadline ?? <span className="text-fg-muted">None</span> },
          { key: "official", header: "Official deadline", hideOnMobile: true, render: (r) => r.next_deadline ?? <span className="text-fg-muted">Unknown</span> },
          { key: "submitted", header: "Submitted", hideOnMobile: true, render: (r) => r.last_submitted ?? <span className="text-fg-muted">Not submitted</span> },
        ]}
      />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/applications?${new URLSearchParams({ status: f.status, assignee: assigneeParam === "me" ? "me" : "", page: String(page) })}`} />
    </>
  );
}
