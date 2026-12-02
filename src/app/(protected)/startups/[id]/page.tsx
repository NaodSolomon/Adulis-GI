import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveControl, EvidenceList, money, partialDate } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { getStartup, pickers } from "@/server/data/market";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { removeStartupDetailAction } from "../../directory-actions";
import { EvidenceForm, StartupDetailForm } from "../../directory-forms";

export const metadata: Metadata = { title: "Startup" };

function Remove({ startupId, detail, fields, noun }: { startupId: string; detail: string; fields: Record<string, string>; noun: string }) {
  return (
    <form action={removeStartupDetailAction}>
      <input type="hidden" name="startupId" value={startupId} />
      <input type="hidden" name="detail" value={detail} />
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button type="submit" className="inline-flex min-h-6 min-w-6 items-center px-1 text-xs text-danger underline underline-offset-2" aria-label={`Remove ${noun}`}>Remove</button>
    </form>
  );
}

const amountText = (amount: unknown, currency: unknown) => (amount === null ? "Amount undisclosed" : `${money(amount)} ${String(currency)}`);

export default async function StartupPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const { accountId } = await requireFounderPage("full", `/startups/${id}`);
  const sql = getSql()!;
  const data = await getStartup(sql, id);
  if (!data) notFound();
  const flags = await searchParams;
  const s = data.startup;
  const archived = s.archived_at !== null;
  const { cycles, investors } = archived ? { cycles: [], investors: [] } : await pickers(sql);
  return (
    <>
      <PageHeader
        title={String(s.name)}
        description={`${label(String(s.operating_status))} · ${label(String(s.funding_stage))}${s.sector ? ` · ${s.sector}` : ""}`}
        breadcrumbs={[{ href: "/startups", label: "Startups" }, { label: String(s.name) }]}
        actions={<>{!archived && <Link href={`/startups/${id}/edit`} className={buttonClass("primary")}>Edit</Link>}<ArchiveControl entity="startup" id={id} version={Number(s.version)} archived={archived} noun="startup" /></>}
      />
      {flags.saved && <Notice tone="success">Saved.</Notice>}
      {flags.conflict && <Notice tone="danger">Someone else changed this record first. Review the latest version and try again.</Notice>}
      {archived && <Notice tone="warning">This startup is archived; its funding history and evidence are kept.</Notice>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Profile">
          <DetailList items={[
            { label: "Operating status", value: label(String(s.operating_status)) },
            { label: "Funding stage", value: label(String(s.funding_stage)) },
            { label: "Founded", value: s.founded_year },
            { label: "Country", value: s.country_code },
            { label: "Industry / sector", value: s.sector },
            { label: "Website", value: s.website ? <a className="underline" href={String(s.website)} rel="noopener noreferrer nofollow" target="_blank">{String(s.website)}</a> : null },
            { label: "Relevance to Adulis (manual)", value: label(String(s.relevance)) },
            { label: "Description", value: s.description },
            { label: "Business model", value: s.business_model },
          ]} />
        </Card>
        <Card title="Disclosed funding recorded here">
          <p className="mb-2 text-sm text-fg-muted">Derived from this database: the sum of disclosed, standalone, non-cancelled funding events. Cumulative, incremental and target figures are not added. This is not a published statistic.</p>
          {data.totals.length === 0 ? <p className="text-fg-muted">No disclosed standalone amounts.</p> : (
            <ul>{data.totals.map((t) => <li key={String(t.currency)}><span className="font-medium">{money(t.total)} {String(t.currency)}</span> <span className="text-fg-muted">across {Number(t.events)} {Number(t.events) === 1 ? "event" : "events"}</span></li>)}</ul>
          )}
        </Card>
        <Card title="Funding events">
          <p className="mb-2 text-sm text-fg-muted">One record per economic event; each participating investor is linked to it, never counted as a separate event.</p>
          {data.transactions.length === 0 ? <p className="text-fg-muted">No funding events recorded.</p> : (
            <ul className="flex flex-col gap-4">{data.transactions.map((t) => {
              const tid = String(t.id);
              const people = data.participants.filter((p) => p.transaction_id === t.id);
              return (
                <li key={tid} className="rounded-md border border-line p-3">
                  <p className="font-medium">{label(String(t.kind))} · {label(String(t.stage))} · {amountText(t.amount, t.currency)}</p>
                  <p className="text-sm text-fg-muted">{partialDate(t.announced_on, t.date_precision)} · <StatusBadge tone="neutral">{label(String(t.status))}</StatusBadge> · Amount basis: {label(String(t.amount_basis))}{t.cycle_programme ? ` · Programme: ${String(t.cycle_programme)}` : ""}</p>
                  {t.description ? <p className="mt-1 text-sm">{String(t.description)}</p> : null}
                  <p className="mt-2 text-sm font-medium">Investors</p>
                  {people.length === 0 ? <p className="text-sm text-fg-muted">No investors linked.</p> : (
                    <ul className="text-sm">{people.map((p) => (
                      <li key={String(p.investor_id)} className="flex items-center justify-between gap-2">
                        <span><Link className="underline" href={`/investors/${String(p.investor_id)}`}>{String(p.investor)}</Link> · {label(String(p.role))}{p.disclosed_amount !== null ? ` · ${money(p.disclosed_amount)} ${String(t.currency ?? "")}` : ""}</span>
                        {!archived && <Remove startupId={id} detail="participant" noun={`${String(p.investor)} from this funding event`} fields={{ transactionId: tid, investorId: String(p.investor_id) }} />}
                      </li>
                    ))}</ul>
                  )}
                  {!archived && investors.length > 0 && <details className="mt-2"><summary className="cursor-pointer text-sm font-medium">Link an investor</summary><div className="mt-2"><StartupDetailForm startupId={id} detail="participant" investors={investors} transactionId={tid} /></div></details>}
                  {!archived && investors.length === 0 && <p className="mt-2 text-sm text-fg-muted">Add investors in the <Link className="underline" href="/investors">investor directory</Link> to link them.</p>}
                </li>
              );
            })}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add a funding event</summary><div className="mt-3"><StartupDetailForm startupId={id} detail="transaction" cycles={cycles} /></div></details>}
        </Card>
        <Card title="Company events">
          {data.events.length === 0 ? <p className="text-fg-muted">No events recorded.</p> : (
            <ul className="flex flex-col gap-1">{data.events.map((e) => (
              <li key={String(e.id)} className="flex items-center justify-between gap-2">
                <span>{partialDate(e.event_date, e.date_precision)} · <span className="font-medium">{label(String(e.kind))}</span>{e.description ? ` · ${String(e.description)}` : ""}</span>
                {!archived && <Remove startupId={id} detail="event" noun={`${label(String(e.kind))} event`} fields={{ id: String(e.id) }} />}
              </li>
            ))}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add an event</summary><div className="mt-3"><StartupDetailForm startupId={id} detail="event" /></div></details>}
        </Card>
        <Card title="Programme participation">
          {data.participation.length === 0 ? <p className="text-fg-muted">No accelerator, grant or competition participation recorded.</p> : (
            <ul className="flex flex-col gap-1">{data.participation.map((p) => (
              <li key={`${String(p.cycle_id)}-${String(p.outcome)}`} className="flex items-center justify-between gap-2">
                <span>{String(p.programme)} · {String(p.cycle_label)} · {label(String(p.outcome))}</span>
                {!archived && <Remove startupId={id} detail="participation" noun={`${String(p.programme)} participation`} fields={{ cycleId: String(p.cycle_id), outcome: String(p.outcome) }} />}
              </li>
            ))}</ul>
          )}
          {!archived && cycles.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add participation</summary><div className="mt-3"><StartupDetailForm startupId={id} detail="participation" cycles={cycles} /></div></details>}
        </Card>
        <Card title="Sources and evidence">
          <EvidenceList evidence={data.evidence} />
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Attach a source</summary><div className="mt-3"><EvidenceForm target="startup" targetId={id} returnPath={`/startups/${id}`} /></div></details>}
        </Card>
      </div>
      <NotesPanel accountId={accountId} target="startup" targetId={id} returnPath={`/startups/${id}`} readOnly={archived} />
      <RevisionHistory entity="startup" id={id} />
    </>
  );
}
