import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryFilters, Pagination } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { listOrganizations, ORG_TYPES, PAGE_SIZE } from "@/server/data/directories";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Organizations" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function OrganizationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireFounderPage("full", "/organizations");
  const p = await searchParams;
  const f = { q: one(p.q), type: one(p.type), archived: one(p.archived), page: one(p.page) || "1" };
  const result = await listOrganizations(getSql()!, f);
  return (
    <>
      <PageHeader title="Organizations" description="Organisers, sponsors, funders and other institutions, recorded once and linked everywhere." actions={<Link href="/organizations/new" className={buttonClass("primary")}>New organization</Link>} />
      <DirectoryFilters q={f.q} type={f.type} archived={f.archived} types={ORG_TYPES} typeLabel="Type" ariaLabel="Filter organizations" />
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "organization" : "organizations"}</p>
      <DataTable
        caption="Organizations"
        rows={result.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No organizations found">Organizations are created here, or automatically when you name an organiser or an investor&apos;s firm.</EmptyState>}
        columns={[
          { key: "name", header: "Name", render: (r) => <Link className="font-medium underline-offset-2 hover:underline" href={`/organizations/${r.id}`}>{r.name}</Link> },
          { key: "type", header: "Type", render: (r) => label(r.org_type) },
          { key: "country", header: "Country", hideOnMobile: true, render: (r) => r.country_code ?? <span className="text-fg-muted">Unknown</span> },
          { key: "links", header: "Linked", hideOnMobile: true, align: "right", render: (r) => `${r.opportunities} opp. · ${r.investors} inv.` },
        ]}
      />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/organizations?${new URLSearchParams({ ...f, page: String(page) })}`} />
    </>
  );
}
