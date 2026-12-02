import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { allowedNext, canRecordSubmission, statusTone, type ApplicationStatus } from "@/lib/application-rules";
import { label } from "@/lib/labels";
import { activeFounders, getApplication } from "@/server/data/applications";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { ApplicationDetailsForm, StatusForm, SubmissionForm } from "../forms";

export const metadata: Metadata = { title: "Application" };
const when = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 16).replace("T", " ") + " UTC" : String(d ?? ""));

export default async function ApplicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const { accountId } = await requireFounderPage("full", `/applications/${id}`);
  const sql = getSql()!;
  const [data, founders] = await Promise.all([getApplication(sql, id), activeFounders(sql)]);
  if (!data) notFound();
  const flags = await searchParams;
  const a = data.application;
  const status = a.status as ApplicationStatus;
  const hasSubmission = data.submissions.length > 0;
  const ref = { id, version: Number(a.version) };
  return (
    <>
      <PageHeader
        title={String(a.programme)}
        description={`${String(a.cycle_label)} · application`}
        breadcrumbs={[{ href: "/applications", label: "Applications" }, { label: String(a.programme) }]}
        actions={<Link className="text-sm underline" href={`/opportunities/${String(a.cycle_id)}`}>Open the opportunity</Link>}
      />
      {flags.created && <Notice tone="success">Tracking started as shortlisted. Nothing has been submitted.</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={statusTone[status] ?? "neutral"}>Status: {label(status)}</StatusBadge>
        {!hasSubmission && <StatusBadge tone="neutral">Not submitted</StatusBadge>}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Details">
          <DetailList items={[
            { label: "Assigned founder", value: a.assignee },
            { label: "Internal deadline", value: a.internal_deadline ? `${String(a.internal_deadline)} (internal, not official)` : null },
            { label: "Working notes", value: a.notes },
          ]} />
          <details><summary className="cursor-pointer text-sm font-medium">Edit details</summary><div className="mt-3"><ApplicationDetailsForm app={{ ...ref, assignee_id: a.assignee_id, internal_deadline: a.internal_deadline, notes: a.notes }} founders={founders} /></div></details>
        </Card>
        <Card title="Status">
          <StatusForm app={ref} allowed={allowedNext(status, hasSubmission)} />
        </Card>
        <Card title="Submissions">
          {data.submissions.length === 0 ? <p className="text-fg-muted">No submission recorded. Shortlisting or preparing is not a submission.</p> : (
            <ul className="flex flex-col gap-1">{data.submissions.map((s) => (
              <li key={String(s.id)}>Submitted on <span className="font-medium">{String(s.submitted_on)}</span>{s.reference ? ` · reference ${String(s.reference)}` : ""} · recorded by {String(s.recorder)}</li>
            ))}</ul>
          )}
          {canRecordSubmission(status) && <details><summary className="cursor-pointer text-sm font-medium">Record a submission</summary><div className="mt-3"><SubmissionForm app={ref} /></div></details>}
        </Card>
        <Card title="Status history">
          <ol className="flex flex-col gap-1 text-sm">{data.events.map((e) => (
            <li key={String(e.id)}>{when(e.at)} · {e.from_status ? `${label(String(e.from_status))} → ` : ""}<span className="font-medium">{label(String(e.to_status))}</span> · {String(e.actor)}{e.reason ? ` · ${String(e.reason)}` : ""}</li>
          ))}</ol>
        </Card>
      </div>
      <NotesPanel accountId={accountId} target="application" targetId={id} returnPath={`/applications/${id}`} />
      <RevisionHistory entity="application" id={id} />
    </>
  );
}
