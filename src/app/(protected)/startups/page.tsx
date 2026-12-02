import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryFilters, Pagination } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { listStartups, OPERATING_STATUS, PAGE_SIZE } from "@/server/data/market";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Startups" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const statusTone = { active: "success", inactive: "warning", acquired: "info", shut_down: "neutral", unknown: "neutral" } as const;

export default async function StartupsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireFounderPage("full", "/startups");
  const p = await searchParams;
  const f = { q: one(p.q), type: one(p.type), archived: one(p.archived), page: one(p.page) || "1" };
  const result = await listStartups(getSql()!, f);
  return (
    <>
      <PageHeader title="Startups" description="Comparable and peer startups, their funding events and programme participation, recorded manually." actions={<Link href="/startups/new" className={buttonClass("primary")}>New startup</Link>} />
      <DirectoryFilters q={f.q} type={f.type} archived={f.archived} types={OPERATING_STATUS} typeLabel="Operating status" ariaLabel="Filter startups" />
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "startup" : "startups"}</p>
      <DataTable
        caption="Startups"
        rows={result.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No startups found">Add startups manually. Nothing is imported or inferred.</EmptyState>}
        columns={[
          { key: "name", header: "Startup", render: (r) => <div className="flex flex-col"><Link className="font-medium underline-offset-2 hover:underline" href={`/startups/${r.id}`}>{r.name}</Link>{r.sector && <span className="text-xs text-fg-muted">{r.sector}</span>}</div> },
          { key: "status", header: "Operating status", render: (r) => <StatusBadge tone={statusTone[r.operating_status as keyof typeof statusTone] ?? "neutral"}>{label(r.operating_status)}</StatusBadge> },
          { key: "stage", header: "Funding stage", hideOnMobile: true, render: (r) => label(r.funding_stage) },
          { key: "country", header: "Country", hideOnMobile: true, render: (r) => r.country_code ?? <span className="text-fg-muted">Unknown</span> },
        ]}
      />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/startups?${new URLSearchParams({ ...f, page: String(page) })}`} />
    </>
  );
}
