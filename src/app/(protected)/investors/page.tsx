import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryFilters, Pagination, range } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { INVESTOR_TYPES, listInvestors, PAGE_SIZE } from "@/server/data/directories";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Investors" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const relevanceTone = { high: "success", medium: "info", low: "neutral", not_relevant: "neutral", unknown: "neutral" } as const;

export default async function InvestorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireFounderPage("full", "/investors");
  const p = await searchParams;
  const f = { q: one(p.q), type: one(p.type), archived: one(p.archived), page: one(p.page) || "1" };
  const result = await listInvestors(getSql()!, f);
  return (
    <>
      <PageHeader title="Investors" description="Venture funds, angels, development finance and other investors, including those without an open call." actions={<Link href="/investors/new" className={buttonClass("primary")}>New investor</Link>} />
      <DirectoryFilters q={f.q} type={f.type} archived={f.archived} types={INVESTOR_TYPES} typeLabel="Investor type" ariaLabel="Filter investors" />
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "investor" : "investors"}</p>
      <DataTable
        caption="Investors"
        rows={result.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No investors found">Add investors manually; scoring and outreach aren&apos;t automated.</EmptyState>}
        columns={[
          { key: "name", header: "Investor", render: (r) => <div className="flex flex-col"><Link className="font-medium underline-offset-2 hover:underline" href={`/investors/${r.id}`}>{r.name}</Link>{r.organization && <span className="text-xs text-fg-muted">{r.organization}</span>}</div> },
          { key: "type", header: "Type", render: (r) => label(r.investor_type) },
          { key: "cheque", header: "Cheque size", hideOnMobile: true, render: (r) => range(r.check_min, r.check_max, r.currency) ?? <span className="text-fg-muted">Unknown</span> },
          { key: "relevance", header: "Relevance (manual)", hideOnMobile: true, render: (r) => <StatusBadge tone={relevanceTone[(r.relevance ?? "unknown") as keyof typeof relevanceTone]}>{label(r.relevance ?? "unknown")}</StatusBadge> },
        ]}
      />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/investors?${new URLSearchParams({ ...f, page: String(page) })}`} />
    </>
  );
}
