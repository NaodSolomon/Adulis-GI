import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/layout";
import { listInvestors, listOrganizations } from "@/server/data/directories";
import { listReports, listStartups } from "@/server/data/market";
import { listOpportunities } from "@/server/data/opportunities";
import { listSources } from "@/server/data/sources";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Search" };
const SHOWN = 5;

type Hit = { href: string; title: string; detail?: string | null };

function Section({ title, hits, total, all }: { title: string; hits: Hit[]; total: number; all: string }) {
  return (
    <Card title={`${title} (${total})`}>
      {hits.length === 0 ? <p className="text-fg-muted">No matches.</p> : (
        <ul className="flex flex-col gap-1">{hits.slice(0, SHOWN).map((h) => (
          <li key={h.href}><Link className="font-medium underline-offset-2 hover:underline" href={h.href}>{h.title}</Link>{h.detail ? <span className="text-sm text-fg-muted"> · {h.detail}</span> : null}</li>
        ))}</ul>
      )}
      {total > SHOWN && <Link className="text-sm underline" href={all}>See all {total}</Link>}
    </Card>
  );
}

/** Searches the shared directories by name/title. Notes are never searched here: private notes stay private (D-41). */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { accountId } = await requireFounderPage("full", "/search");
  const raw = (await searchParams).q;
  const q = ((Array.isArray(raw) ? raw[0] : raw) ?? "").trim().slice(0, 200);
  const sql = getSql()!;
  const enc = encodeURIComponent(q);
  const results = q
    ? await Promise.all([
        listOpportunities(sql, { q }, accountId), listInvestors(sql, { q }), listOrganizations(sql, { q }), listStartups(sql, { q }), listReports(sql, { q }), listSources(sql, { q }),
      ])
    : null;
  return (
    <>
      <PageHeader title="Search" description="Find opportunities, investors, organizations, startups, funding reports and sources by name." />
      <form method="get" role="search" aria-label="Search all directories" className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium text-fg">Search for
          <input name="q" type="search" defaultValue={q} required maxLength={200} className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2 text-base text-fg" />
        </label>
        <button type="submit" className={buttonClass("primary")}>Search</button>
      </form>
      {results && (() => {
        const [opps, investors, orgs, startups, reports, sources] = results;
        const total = opps.total + investors.total + orgs.total + startups.total + reports.total + sources.total;
        return (
          <>
            <p className="text-sm text-fg-muted" aria-live="polite">{total} {total === 1 ? "match" : "matches"} for “{q}”</p>
            <div className="grid gap-6 xl:grid-cols-2">
              <Section title="Opportunities" total={opps.total} all={`/opportunities?q=${enc}`} hits={opps.rows.map((r) => ({ href: `/opportunities/${r.cycle_id}`, title: r.master_name, detail: r.cycle_label }))} />
              <Section title="Investors" total={investors.total} all={`/investors?q=${enc}`} hits={investors.rows.map((r) => ({ href: `/investors/${r.id}`, title: r.name, detail: r.organization }))} />
              <Section title="Organizations" total={orgs.total} all={`/organizations?q=${enc}`} hits={orgs.rows.map((r) => ({ href: `/organizations/${r.id}`, title: r.name }))} />
              <Section title="Startups" total={startups.total} all={`/startups?q=${enc}`} hits={startups.rows.map((r) => ({ href: `/startups/${r.id}`, title: r.name, detail: r.sector }))} />
              <Section title="Funding reports" total={reports.total} all={`/funding-reports?q=${enc}`} hits={reports.rows.map((r) => ({ href: `/funding-reports/${r.id}`, title: r.title, detail: r.publisher }))} />
              <Section title="Sources" total={sources.total} all={`/sources?q=${enc}`} hits={sources.rows.map((r) => ({ href: `/sources/${r.id}`, title: r.title, detail: r.publisher }))} />
            </div>
          </>
        );
      })()}
    </>
  );
}
