import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryFilters, Pagination } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState, StatusBadge } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/layout";
import { label, toneForStatus } from "@/lib/labels";
import { listSources, PAGE_SIZE, VERIFICATION } from "@/server/data/sources";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Sources" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function SourcesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireFounderPage("full", "/sources");
  const p = await searchParams;
  const f = { q: one(p.q), type: one(p.type), archived: one(p.archived), page: one(p.page) || "1" };
  const result = await listSources(getSql()!, f);
  return (
    <>
      <PageHeader title="Sources" description="Links, pasted text and private files behind every record, with dated revisions and verification." actions={<Link href="/sources/new" className={buttonClass("primary")}>New source</Link>} />
      <DirectoryFilters q={f.q} type={f.type} archived={f.archived} types={VERIFICATION} typeLabel="Verification" ariaLabel="Filter sources" />
      <p className="text-sm text-fg-muted" aria-live="polite">{result.total} {result.total === 1 ? "source" : "sources"}</p>
      <DataTable
        caption="Sources"
        rows={result.rows}
        rowKey={(r) => r.id}
        empty={<EmptyState title="No sources found">Sources are added manually or when evidence is attached. AGI never fetches links.</EmptyState>}
        columns={[
          { key: "title", header: "Source", render: (r) => <div className="flex flex-col"><Link className="font-medium underline-offset-2 hover:underline" href={`/sources/${r.id}`}>{r.title}</Link>{(r.publisher ?? r.url) && <span className="break-all text-xs text-fg-muted">{r.publisher ?? r.url}</span>}</div> },
          { key: "verification", header: "Verification", render: (r) => <StatusBadge tone={toneForStatus[r.verification] ?? "neutral"}>{label(r.verification)}</StatusBadge> },
          { key: "revision", header: "Revision", hideOnMobile: true, render: (r) => r.current_revision },
          { key: "use", header: "Cited by / files", hideOnMobile: true, render: (r) => `${r.citations} / ${r.files}` },
        ]}
      />
      <Pagination page={result.page} total={result.total} pageSize={PAGE_SIZE} href={(page) => `/sources?${new URLSearchParams({ ...f, page: String(page) })}`} />
    </>
  );
}
