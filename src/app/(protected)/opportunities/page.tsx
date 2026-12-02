import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { label, toneForStatus } from "@/lib/labels";
import { listCategories, listOpportunities, PAGE_SIZE, STATUSES, type OpportunityRow } from "@/server/data/opportunities";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { QuickCaptureForm } from "./forms";

export const metadata: Metadata = { title: "Opportunity library" };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireFounderPage("full", "/opportunities");
  const sql = getSql()!;
  const params = await searchParams;
  const filters = { q: one(params.q), category: one(params.category), status: one(params.status), archived: one(params.archived), page: one(params.page) || "1" };
  const [categories, result] = await Promise.all([listCategories(sql), listOpportunities(sql, filters)]);
  const catName = new Map(categories.map((c) => [c.code, c.name]));
  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const link = (page: number) => `/opportunities?${new URLSearchParams({ ...filters, page: String(page) }).toString()}`;

  return (
    <>
      <PageHeader
        title="Opportunity library"
        description="Accelerators, grants, competitions and every other funding opportunity you collect."
        actions={<Link href="/opportunities/new" className={buttonClass("primary")}>New opportunity</Link>}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section aria-labelledby="results-heading" className="flex min-w-0 flex-col gap-4">
          <h2 id="results-heading" className="sr-only">Opportunities</h2>
          <form method="get" className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Filter opportunities">
            <label className="flex flex-col gap-1 text-sm font-medium text-fg">Search
              <input name="q" defaultValue={filters.q} className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-fg">Category
              <select name="category" defaultValue={filters.category} className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg">
                <option value="">All categories</option>
                {categories.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-fg">Status
              <select name="status" defaultValue={filters.status} className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg">
                <option value="">Any status</option>
                {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-fg">Records
              <select name="archived" defaultValue={filters.archived} className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg">
                <option value="">Active</option>
                <option value="1">Archived</option>
              </select>
            </label>
            <div className="sm:col-span-2 xl:col-span-4">
              <button type="submit" className={buttonClass("secondary")}>Apply filters</button>
            </div>
          </form>
          <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "opportunity" : "opportunities"}</p>
          <DataTable<OpportunityRow>
            caption="Opportunities"
            rows={result.rows}
            rowKey={(r) => r.cycle_id}
            empty={<EmptyState title={filters.q || filters.category || filters.status ? "No opportunities match these filters" : "No opportunities yet"}>Use quick capture to record one in seconds; details can be completed later.</EmptyState>}
            columns={[
              { key: "name", header: "Opportunity", render: (r) => (
                <div className="flex flex-col gap-1">
                  <Link href={`/opportunities/${r.cycle_id}`} className="font-medium text-fg underline-offset-2 hover:underline">{r.master_name}</Link>
                  <span className="text-xs text-fg-muted">{r.cycle_label}{r.organizer ? ` · ${r.organizer}` : ""}</span>
                  {r.needs_research && <span><StatusBadge tone="warning">Needs research</StatusBadge></span>}
                </div>
              ) },
              { key: "categories", header: "Categories", hideOnMobile: true, render: (r) => r.categories.length ? r.categories.map((c) => catName.get(c) ?? c).join(", ") : <span className="text-fg-muted">Not set</span> },
              { key: "status", header: "Status", render: (r) => <StatusBadge tone={toneForStatus[r.status] ?? "neutral"}>{label(r.status)}</StatusBadge> },
              { key: "deadline", header: "Next deadline", hideOnMobile: true, render: (r) => r.next_deadline ?? <span className="text-fg-muted">Unknown</span> },
              { key: "priority", header: "Priority", hideOnMobile: true, render: (r) => <StatusBadge tone={toneForStatus[r.priority] ?? "neutral"}>{label(r.priority)}</StatusBadge> },
              { key: "verification", header: "Verification", hideOnMobile: true, render: (r) => label(r.verification) },
            ]}
          />
          {pages > 1 && (
            <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
              {result.page > 1 && <Link className={buttonClass("secondary")} href={link(result.page - 1)}>Previous</Link>}
              <span>Page {result.page} of {pages}</span>
              {result.page < pages && <Link className={buttonClass("secondary")} href={link(result.page + 1)}>Next</Link>}
            </nav>
          )}
        </section>
        <aside>
          <Card title="Quick capture">
            <p className="mb-3 text-fg-muted">Title and a source are enough. Everything else can be completed later; unknown details stay marked as unknown.</p>
            <QuickCaptureForm categories={categories} />
          </Card>
        </aside>
      </div>
    </>
  );
}
