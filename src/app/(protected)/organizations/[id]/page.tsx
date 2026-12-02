import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveControl, EvidenceList } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { getOrganization } from "@/server/data/directories";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { EvidenceForm } from "../../directory-forms";

export const metadata: Metadata = { title: "Organization" };

export default async function OrganizationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const { accountId } = await requireFounderPage("full", `/organizations/${id}`);
  const data = await getOrganization(getSql()!, id);
  if (!data) notFound();
  const flags = await searchParams;
  const o = data.org;
  const archived = o.archived_at !== null;
  return (
    <>
      <PageHeader
        title={String(o.name)}
        description={label(String(o.org_type))}
        breadcrumbs={[{ href: "/organizations", label: "Organizations" }, { label: String(o.name) }]}
        actions={<>{!archived && <Link href={`/organizations/${id}/edit`} className={buttonClass("primary")}>Edit</Link>}<ArchiveControl entity="organization" id={id} version={Number(o.version)} archived={archived} noun="organization" /></>}
      />
      {flags.saved && <Notice tone="success">Saved.</Notice>}
      {flags.conflict && <Notice tone="danger">Someone else changed this record first. Review the latest version and try again.</Notice>}
      {archived && <Notice tone="warning">This organization is archived; its links and history are kept.</Notice>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Profile">
          <DetailList items={[
            { label: "Type", value: label(String(o.org_type)) },
            { label: "Country", value: o.country_code },
            { label: "Website", value: o.website ? <a className="underline" href={String(o.website)} rel="noopener noreferrer nofollow" target="_blank">{String(o.website)}</a> : null },
            { label: "Description", value: o.description },
          ]} />
        </Card>
        <Card title="Linked records">
          <h3 className="text-sm font-semibold">Opportunities organised</h3>
          {data.opportunities.length === 0 ? <p className="text-fg-muted">None recorded.</p> : <ul className="mb-3">{data.opportunities.map((x) => <li key={String(x.cycle_id)}><Link className="underline" href={`/opportunities/${String(x.cycle_id)}`}>{String(x.name)}</Link> · {String(x.cycle_label)}</li>)}</ul>}
          <h3 className="text-sm font-semibold">Investors</h3>
          {data.investors.length === 0 ? <p className="text-fg-muted">None recorded.</p> : <ul>{data.investors.map((x) => <li key={String(x.id)}><Link className="underline" href={`/investors/${String(x.id)}`}>{String(x.name)}</Link> · {label(String(x.investor_type))}</li>)}</ul>}
        </Card>
        <Card title="Sources and evidence">
          <EvidenceList evidence={data.evidence} />
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Attach a source</summary><div className="mt-3"><EvidenceForm target="organization" targetId={id} returnPath={`/organizations/${id}`} /></div></details>}
        </Card>
      </div>
      <NotesPanel accountId={accountId} target="organization" targetId={id} returnPath={`/organizations/${id}`} readOnly={archived} />
      <RevisionHistory entity="organization" id={id} />
    </>
  );
}
