import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveControl, EvidenceList, isoDate, money } from "@/components/directory";
import { buttonClass } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { label } from "@/lib/labels";
import { getReport } from "@/server/data/market";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { newReportRevisionAction } from "../../directory-actions";
import { EvidenceForm, StatisticForm } from "../../directory-forms";

export const metadata: Metadata = { title: "Funding report" };

const period = (start: unknown, end: unknown) => (start || end ? `${isoDate(start) ?? "?"} to ${isoDate(end) ?? "?"}` : null);

export default async function FundingReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const { accountId } = await requireFounderPage("full", `/funding-reports/${id}`);
  const data = await getReport(getSql()!, id);
  if (!data) notFound();
  const flags = await searchParams;
  const r = data.report;
  const archived = r.archived_at !== null;
  const current = r.report_status === "current";
  const editable = current && !archived;
  return (
    <>
      <PageHeader
        title={String(r.title)}
        description={`${r.publisher ? `${String(r.publisher)} · ` : ""}${label(String(r.report_status))} edition`}
        breadcrumbs={[{ href: "/funding-reports", label: "Funding reports" }, { label: String(r.title) }]}
        actions={<>
          {editable && <Link href={`/funding-reports/${id}/edit`} className={buttonClass("primary")}>Edit</Link>}
          {editable && (
            <form action={newReportRevisionAction}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="version" value={Number(r.version)} />
              <button type="submit" className={buttonClass("secondary")}>New edition</button>
            </form>
          )}
          <ArchiveControl entity="report" id={id} version={Number(r.version)} archived={archived} noun="report" />
        </>}
      />
      {flags.saved && <Notice tone="success">Saved.</Notice>}
      {flags.conflict && <Notice tone="danger">This edition changed or was superseded first. Review the latest version and try again.</Notice>}
      {!current && <Notice tone="warning">This edition is {label(String(r.report_status)).toLowerCase()}. It and its statistics are kept unchanged as history.</Notice>}
      {archived && <Notice tone="warning">This report is archived.</Notice>}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Report">
          <DetailList items={[
            { label: "Publisher", value: r.publisher },
            { label: "Published on", value: isoDate(r.published_on) },
            { label: "Period covered", value: period(r.period_start, r.period_end) },
            { label: "Link", value: r.url ? <a className="break-all underline" href={String(r.url)} rel="noopener noreferrer nofollow" target="_blank">{String(r.url)}</a> : null },
            { label: "Methodology and provenance", value: r.methodology },
          ]} />
        </Card>
        <Card title="Editions">
          <ol className="flex flex-col gap-1">{data.editions.map((e, n) => (
            <li key={String(e.id)}>
              {n + 1}. {e.id === r.id ? <span className="font-medium">{String(e.title)} (this edition)</span> : <Link className="underline" href={`/funding-reports/${String(e.id)}`}>{String(e.title)}</Link>}{" "}
              <StatusBadge tone={e.report_status === "current" ? "success" : "neutral"}>{label(String(e.report_status))}</StatusBadge>
            </li>
          ))}</ol>
        </Card>
      </div>
      <Card title="Statistics as published">
        <p className="mb-2 text-sm text-fg-muted">Figures copied from the report exactly as published. They are not calculated from this database and are not verified by AGI.</p>
        <DataTable
          caption="Published statistics"
          rows={data.statistics}
          rowKey={(s) => String(s.id)}
          empty={<p className="text-fg-muted">No statistics recorded.</p>}
          columns={[
            { key: "metric", header: "Metric", render: (s) => String(s.metric) },
            { key: "value", header: "Value", render: (s) => (s.value === null ? <span className="text-fg-muted">Not given</span> : `${money(s.value)} ${String(s.currency ?? s.unit)}`) },
            { key: "unit", header: "Unit", hideOnMobile: true, render: (s) => String(s.unit) },
            { key: "period", header: "Period", hideOnMobile: true, render: (s) => period(s.period_start, s.period_end) ?? <span className="text-fg-muted">As report</span> },
            { key: "scope", header: "Scope", hideOnMobile: true, render: (s) => (s.scope ? String(s.scope) : <span className="text-fg-muted">Not stated</span>) },
          ]}
        />
        {editable && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add a published statistic</summary><div className="mt-3"><StatisticForm reportId={id} /></div></details>}
      </Card>
      <Card title="Sources and evidence">
        <EvidenceList evidence={data.evidence} />
        {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Attach a source</summary><div className="mt-3"><EvidenceForm target="report" targetId={id} returnPath={`/funding-reports/${id}`} /></div></details>}
      </Card>
      <NotesPanel accountId={accountId} target="report" targetId={id} returnPath={`/funding-reports/${id}`} readOnly={archived} />
      <RevisionHistory entity="funding_report" id={id} />
    </>
  );
}
