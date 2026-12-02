import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { listCategories, PAGE_SIZE } from "@/server/data/opportunities";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { QuickCaptureForm } from "./forms";
import { listWithFeedback, OpportunityFilters, OpportunityTable, readFilters } from "./table";

export const metadata: Metadata = { title: "Opportunity library" };

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { accountId } = await requireFounderPage("full", "/opportunities");
  const sql = getSql()!;
  const f = readFilters(await searchParams);
  const categories = await listCategories(sql);
  const { result, invalid } = await listWithFeedback(sql, f, accountId);
  const filtered = Object.entries(f).some(([k, v]) => k !== "page" && k !== "archived" && v);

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
          <OpportunityFilters f={f} categories={categories} ariaLabel="Filter opportunities" />
          {invalid.length > 0 && <Notice tone="danger" title="Check the filters">{invalid.join(" ")}</Notice>}
          <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "opportunity" : "opportunities"}</p>
          <OpportunityTable
            rows={result.rows}
            categories={categories}
            emptyTitle={filtered ? "No opportunities match these filters" : "No opportunities yet"}
            emptyText="Use quick capture to record one in seconds; details can be completed later."
          />
          <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/opportunities?${new URLSearchParams({ ...f, page: String(page) })}`} />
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
