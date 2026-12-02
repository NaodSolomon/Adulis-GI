import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveControl, EvidenceList, money, range } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { getInvestor } from "@/server/data/directories";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { removeInvestorDetailAction } from "../../directory-actions";
import { EvidenceForm, InvestorDetailForm } from "../../directory-forms";

export const metadata: Metadata = { title: "Investor" };

function Remove({ investorId, detail, fields }: { investorId: string; detail: string; fields: Record<string, string> }) {
  return (
    <form action={removeInvestorDetailAction}>
      <input type="hidden" name="investorId" value={investorId} />
      <input type="hidden" name="detail" value={detail} />
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className="inline-flex min-h-6 min-w-6 items-center px-1 text-xs text-danger underline underline-offset-2">Remove</button>
    </form>
  );
}

export default async function InvestorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const { accountId } = await requireFounderPage("full", `/investors/${id}`);
  const data = await getInvestor(getSql()!, id);
  if (!data) notFound();
  const flags = await searchParams;
  const i = data.investor;
  const archived = i.archived_at !== null;
  const latest = data.assessments[0];
  return (
    <>
      <PageHeader
        title={String(i.name)}
        description={`${label(String(i.investor_type))}${i.organization ? ` · ${i.organization}` : ""}`}
        breadcrumbs={[{ href: "/investors", label: "Investors" }, { label: String(i.name) }]}
        actions={<>{!archived && <Link href={`/investors/${id}/edit`} className={buttonClass("primary")}>Edit</Link>}<ArchiveControl entity="investor" id={id} version={Number(i.version)} archived={archived} noun="investor" /></>}
      />
      {flags.saved && <Notice tone="success">Saved.</Notice>}
      {flags.conflict && <Notice tone="danger">Someone else changed this record first. Review the latest version and try again.</Notice>}
      {archived && <Notice tone="warning">This investor is archived; history, portfolio links and evidence are kept.</Notice>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Profile">
          <DetailList items={[
            { label: "Type", value: label(String(i.investor_type)) },
            { label: "Organization", value: i.organization_id ? <Link className="underline" href={`/organizations/${String(i.organization_id)}`}>{String(i.organization)}</Link> : null },
            { label: "Cheque size", value: range(i.check_min, i.check_max, i.currency) },
            { label: "Website", value: i.website ? <a className="underline" href={String(i.website)} rel="noopener noreferrer nofollow" target="_blank">{String(i.website)}</a> : null },
            { label: "Investment thesis", value: i.thesis },
          ]} />
        </Card>
        <Card title="Preferences">
          {data.preferences.length === 0 ? <p className="text-fg-muted">No stage, sector, geography or instrument preferences recorded.</p> : (
            <ul className="flex flex-col gap-1">{data.preferences.map((p) => (
              <li key={`${p.dimension}-${p.code}`} className="flex items-center justify-between gap-2"><span>{label(String(p.dimension))}: <span className="font-medium">{String(p.code)}</span> ({label(String(p.preference))})</span>{!archived && <Remove investorId={id} detail="preference" fields={{ dimension: String(p.dimension), code: String(p.code) }} />}</li>
            ))}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add a preference</summary><div className="mt-3"><InvestorDetailForm investorId={id} detail="preference" /></div></details>}
        </Card>
        <Card title="Public contacts and pitch channels">
          {data.contacts.length === 0 ? <p className="text-fg-muted">No public contacts recorded.</p> : (
            <ul className="flex flex-col gap-1">{data.contacts.map((c) => (
              <li key={String(c.id)} className="flex items-center justify-between gap-2"><span>{label(String(c.kind))}: <span className="break-all">{String(c.value)}</span>{c.is_official_channel ? <span className="ml-1"><StatusBadge tone="info">Official pitch channel</StatusBadge></span> : null}</span>{!archived && <Remove investorId={id} detail="contact" fields={{ id: String(c.id) }} />}</li>
            ))}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add a contact</summary><div className="mt-3"><InvestorDetailForm investorId={id} detail="contact" /></div></details>}
        </Card>
        <Card title="Relevance to Adulis (manual)">
          {latest ? <p><StatusBadge tone="info">{label(String(latest.relevance))}</StatusBadge> <span className="text-fg-muted">by {String(latest.assessed_by_email)}</span>{latest.rationale ? <span className="mt-1 block">{String(latest.rationale)}</span> : null}</p> : <p className="text-fg-muted">Not assessed. No automated score is calculated.</p>}
          {data.assessments.length > 1 && <details className="mt-2"><summary className="cursor-pointer text-sm">Earlier assessments ({data.assessments.length - 1})</summary><ul className="mt-2 text-sm">{data.assessments.slice(1).map((a) => <li key={String(a.id)}>{label(String(a.relevance))} · {String(a.assessed_by_email)}</li>)}</ul></details>}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Record an assessment</summary><div className="mt-3"><InvestorDetailForm investorId={id} detail="assessment" /></div></details>}
        </Card>
        <Card title="Portfolio and previous investments">
          {data.portfolio.length === 0 ? <p className="text-fg-muted">No funding events linked. Link this investor to a startup&apos;s funding event in the startup directory.</p> : (
            <ul className="flex flex-col gap-1">{data.portfolio.map((t) => (
              <li key={String(t.id)}><Link className="underline" href={`/startups/${String(t.startup_id)}`}>{String(t.startup)}</Link> · {label(String(t.kind))} · {t.amount !== null ? `${money(t.amount)} ${String(t.currency)}` : "amount undisclosed"} · {label(String(t.role))}</li>
            ))}</ul>
          )}
        </Card>
        <Card title="Sources and evidence">
          <EvidenceList evidence={data.evidence} />
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Attach a source</summary><div className="mt-3"><EvidenceForm target="investor" targetId={id} returnPath={`/investors/${id}`} /></div></details>}
        </Card>
      </div>
      <NotesPanel accountId={accountId} target="investor" targetId={id} returnPath={`/investors/${id}`} readOnly={archived} />
      <RevisionHistory entity="investor" id={id} />
    </>
  );
}
