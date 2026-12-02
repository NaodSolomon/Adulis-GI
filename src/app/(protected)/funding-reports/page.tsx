import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryFilters, Pagination } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { listReports, PAGE_SIZE, REPORT_STATUS } from "@/server/data/market";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Funding reports" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const statusTone = { current: "success", superseded: "neutral", retracted: "danger" } as const;

export default async function FundingReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireFounderPage("full", "/funding-reports");
  const p = await searchParams;
  const f = { q: one(p.q), type: one(p.type), archived: one(p.archived), page: one(p.page) || "1" };
  const result = await listReports(getSql()!, f);
  return (
    <>
      <PageHeader title="Funding reports" description="Published market and funding reports, with their statistics recorded exactly as published." actions={<Link href="/funding-reports/new" className={buttonClass("primary")}>New report</Link>} />
      <DirectoryFilters q={f.q} type={f.type} archived={f.archived} types={REPORT_STATUS} typeLabel="Edition status" ariaLabel="Filter funding reports" />
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "report" : "reports"}</p>
      <DataTable
        caption="Funding reports"
        rows={result.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No funding reports found">Add reports manually with their publisher, period and methodology.</EmptyState>}
        columns={[
          { key: "title", header: "Report", render: (r) => <div className="flex flex-col"><Link className="font-medium underline-offset-2 hover:underline" href={`/funding-reports/${r.id}`}>{r.title}</Link>{r.publisher && <span className="text-xs text-fg-muted">{r.publisher}</span>}</div> },
          { key: "status", header: "Edition", render: (r) => <StatusBadge tone={statusTone[r.report_status as keyof typeof statusTone] ?? "neutral"}>{label(r.report_status)}</StatusBadge> },
          { key: "published", header: "Published", hideOnMobile: true, render: (r) => r.published_on ?? <span className="text-fg-muted">Unknown</span> },
          { key: "period", header: "Period", hideOnMobile: true, render: (r) => (r.period_start || r.period_end ? `${r.period_start ?? "?"} to ${r.period_end ?? "?"}` : <span className="text-fg-muted">Unknown</span>) },
        ]}
      />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/funding-reports?${new URLSearchParams({ ...f, page: String(page) })}`} />
    </>
  );
}
