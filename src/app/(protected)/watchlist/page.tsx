import type { Metadata } from "next";
import { Pagination } from "@/components/directory";
import { Notice } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { listCategories, PAGE_SIZE } from "@/server/data/opportunities";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { listWithFeedback, OpportunityFilters, OpportunityTable, readFilters } from "../opportunities/table";

export const metadata: Metadata = { title: "My watchlist" };

export default async function WatchlistPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { accountId } = await requireFounderPage("full", "/watchlist");
  const sql = getSql()!;
  const f = readFilters(await searchParams);
  const categories = await listCategories(sql);
  const { result, invalid } = await listWithFeedback(sql, { ...f, watch: "1" }, accountId);
  return (
    <>
      <PageHeader title="My watchlist" description="Opportunities you bookmarked. Your watchlist is private to you; other founders keep their own." />
      <OpportunityFilters f={f} categories={categories} ariaLabel="Filter my watchlist" />
      {invalid.length > 0 && <Notice tone="danger" title="Check the filters">{invalid.join(" ")}</Notice>}
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "opportunity" : "opportunities"} on your watchlist</p>
      <OpportunityTable rows={result.rows} categories={categories} emptyTitle="Nothing on your watchlist here" emptyText="Use “Add to my watchlist” on any opportunity to bookmark it." />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/watchlist?${new URLSearchParams({ ...f, page: String(page) })}`} />
    </>
  );
}
