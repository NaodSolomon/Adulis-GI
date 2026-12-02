import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, DetailList, PageHeader } from "@/components/ui/layout";
import { label, toneForStatus } from "@/lib/labels";
import { getOpportunity, isWatched } from "@/server/data/opportunities";
import { NotesPanel, RevisionHistory } from "@/components/knowledge";
import { activeFounders, applicationForCycle } from "@/server/data/applications";
import { StartApplicationForm } from "../../applications/forms";
import { getSql, requireFounderPage } from "@/server/auth/runtime";
import { archiveAction, removeChildAction, setWatchedAction } from "../actions";
import { AddCycleForm, AssessmentForm, ChildForm } from "../forms";

export const metadata: Metadata = { title: "Opportunity" };

type Row = Record<string, unknown>;
const money = (v: unknown) => (v === null || v === undefined ? null : Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 }));

function amount(b: Row): string {
  if (b.amount_kind === "unknown" || (b.amount_min === null && b.amount_max === null)) return "Amount unknown";
  const cur = String(b.currency ?? "");
  if (b.amount_kind === "range") return `${money(b.amount_min) ?? "?"}–${money(b.amount_max) ?? "?"} ${cur}`;
  if (b.amount_kind === "up_to") return `Up to ${money(b.amount_max ?? b.amount_min)} ${cur}`;
  if (b.amount_kind === "pool") return `Pool of ${money(b.amount_max ?? b.amount_min)} ${cur} (not per recipient)`;
  return `${money(b.amount_min ?? b.amount_max)} ${cur}`;
}

function when(e: Row): string {
  if (e.date_precision === "exact" && e.starts_at instanceof Date) {
    const tz = String(e.source_timezone);
    const local = e.starts_at.toLocaleString("en-GB", { timeZone: tz, dateStyle: "medium", timeStyle: "short" });
    const addis = e.starts_at.toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", dateStyle: "medium", timeStyle: "short" });
    return `${local} (${tz}) · ${addis} Addis Ababa`;
  }
  if (e.date_precision === "date" && e.event_date) {
    const d = e.event_date instanceof Date ? e.event_date.toISOString().slice(0, 10) : String(e.event_date);
    return `${d} (date only: no official time published)`;
  }
  if (e.date_precision === "month") return `${e.event_year}-${String(e.event_month).padStart(2, "0")} (month only)`;
  if (e.date_precision === "year") return `${e.event_year} (year only)`;
  return "Date unknown";
}

function RemoveButton({ cycleId, kind, id }: { cycleId: string; kind: string; id: string }) {
  return (
    <form action={removeChildAction}>
      <input type="hidden" name="cycleId" value={cycleId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="inline-flex min-h-6 min-w-6 items-center px-1 text-xs text-danger underline underline-offset-2">Remove</button>
    </form>
  );
}

export default async function OpportunityDetailPage({ params, searchParams }: { params: Promise<{ cycleId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { cycleId } = await params;
  const { accountId } = await requireFounderPage("full", `/opportunities/${cycleId}`);
  const data = await getOpportunity(getSql()!, cycleId);
  if (!data) notFound();
  const [watched, application, founders] = await Promise.all([isWatched(getSql()!, accountId, cycleId), applicationForCycle(getSql()!, cycleId), activeFounders(getSql()!)]);
  const flags = await searchParams;
  const c = data.cycle;
  const archived = c.archived_at !== null;

  return (
    <>
      <PageHeader
        title={c.master_name}
        description={`${c.cycle_label}${c.organizer ? ` · ${c.organizer}` : ""}`}
        breadcrumbs={[{ href: "/opportunities", label: "Opportunity library" }, { label: c.master_name }]}
        actions={
          <>
            {!archived && <Link href={`/opportunities/${cycleId}/edit`} className={buttonClass("primary")}>Edit</Link>}
            <form action={setWatchedAction}>
              <input type="hidden" name="cycleId" value={cycleId} />
              <input type="hidden" name="watched" value={String(!watched)} />
              <button type="submit" className={buttonClass("secondary")} aria-pressed={watched}>{watched ? "Remove from my watchlist" : "Add to my watchlist"}</button>
            </form>
            <ConfirmDialog
              triggerLabel={archived ? "Restore" : "Archive"}
              title={archived ? "Restore this opportunity?" : "Archive this opportunity?"}
              description={archived ? "It will return to the active library." : "It leaves the active library. Nothing is deleted and it can be restored."}
              confirmLabel={archived ? "Restore" : "Archive"}
              tone={archived ? "primary" : "danger"}
              action={archiveAction}
              hiddenFields={{ cycleId, cycleVersion: String(c.version), archived: String(!archived) }}
            />
          </>
        }
      />
      {flags.captured && <Notice tone="success" title="Captured">Saved as an incomplete record marked for research. Add details whenever you have them.</Notice>}
      {flags.saved && <Notice tone="success">Changes saved.</Notice>}
      {flags.conflict && <Notice tone="danger">Someone else changed this record first. Review the latest version and try again.</Notice>}
      {archived && <Notice tone="warning">This opportunity is archived. It&apos;s kept with its full history and can be restored.</Notice>}

      <div className="flex flex-wrap gap-2">
        <StatusBadge tone={toneForStatus[c.status] ?? "neutral"}>Status: {label(c.status)}</StatusBadge>
        <StatusBadge tone={toneForStatus[c.verification] ?? "neutral"}>{label(c.verification)}</StatusBadge>
        <StatusBadge tone={toneForStatus[c.priority] ?? "neutral"}>Priority: {label(c.priority)}</StatusBadge>
        <StatusBadge tone={toneForStatus[c.eligibility] ?? "neutral"}>Adulis eligibility: {label(c.eligibility)}</StatusBadge>
        {c.needs_research && <StatusBadge tone="warning">Needs research</StatusBadge>}
      </div>

      <Card title="Application">
        {application ? (
          <p className="text-sm">Tracked as <span className="font-medium">{label(application.status)}</span>. <Link className="underline" href={`/applications/${application.id}`}>Open the application</Link></p>
        ) : archived ? <p className="text-sm text-fg-muted">Restore this opportunity to track an application.</p> : (
          <>
            <p className="text-sm text-fg-muted">Not tracked. Tracking starts as shortlisted; nothing counts as submitted until you record a submission.</p>
            <details><summary className="cursor-pointer text-sm font-medium">Track an application</summary><div className="mt-3"><StartApplicationForm cycleId={cycleId} founders={founders} /></div></details>
          </>
        )}
      </Card>
      <Card title="Assessment">
        <p className="text-sm">Targets: {(c.eligible_stages as string[]).length ? (c.eligible_stages as string[]).map((x) => label(x)).join(", ") : <span className="text-fg-muted">stages not stated</span>}</p>
        {!archived && <details><summary className="cursor-pointer text-sm font-medium">Update assessment</summary><div className="mt-3"><AssessmentForm cycle={{ id: cycleId, version: Number(c.version), priority: c.priority, eligibility: c.eligibility, verification: c.verification, needs_research: Boolean(c.needs_research), eligible_stages: c.eligible_stages as string[] }} /></div></details>}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Overview">
          <DetailList items={[
            { label: "Categories", value: data.categories.length ? data.categories.map((x) => `${x.name}${x.is_primary ? " (primary)" : ""}`).join(", ") : null },
            { label: "Recurrence", value: label(c.recurrence) },
            { label: "Attendance", value: label(c.attendance) },
            { label: "Relocation", value: label(c.relocation) },
            { label: "Official website", value: c.master_url ? <a className="underline" href={c.master_url} rel="noopener noreferrer nofollow" target="_blank">{c.master_url}</a> : null },
            { label: "Application link", value: c.application_url ? <a className="underline" href={c.application_url} rel="noopener noreferrer nofollow" target="_blank">{c.application_url}</a> : null },
            { label: "Summary", value: c.summary },
            { label: "Eligibility notes", value: c.eligibility_notes },
            { label: "Participation requirements", value: c.participation_requirements },
          ]} />
        </Card>

        <Card title="Deadlines and dates">
          {data.events.length === 0 ? <p className="text-fg-muted">No dates recorded. Dates aren&apos;t estimated.</p> : (
            <ul className="flex flex-col gap-2">{data.events.map((e) => (
              <li key={String(e.id)}><span className="font-medium">{label(String(e.kind))}</span>: {String(e.title)}<br /><span className="text-fg-muted">{when(e)}</span>{!e.is_official && <span className="ml-1"><StatusBadge>Internal</StatusBadge></span>}</li>
            ))}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Add a date</summary><div className="mt-3"><ChildForm cycleId={cycleId} kind="event" /></div></details>}
        </Card>

        <Card title="Funding and benefits">
          {data.benefits.length === 0 && data.terms.length === 0 ? <p className="text-fg-muted">No funding details recorded. Amounts aren&apos;t assumed.</p> : (
            <ul className="flex flex-col gap-2">
              {data.benefits.map((b) => <li key={String(b.id)} className="flex items-start justify-between gap-2"><span><span className="font-medium">{label(String(b.kind))}</span>: {amount(b)}{b.description ? ` · ${b.description}` : ""}</span>{!archived && <RemoveButton cycleId={cycleId} kind="benefit" id={String(b.id)} />}</li>)}
              {data.terms.map((t) => <li key={String(t.id)} className="flex items-start justify-between gap-2"><span><span className="font-medium">Terms: {label(String(t.mechanism))}</span>{t.equity_min_pct !== null || t.equity_max_pct !== null ? ` · equity ${t.equity_min_pct ?? "?"}–${t.equity_max_pct ?? "?"}%` : ""}{t.interest_pct !== null ? ` · interest ${t.interest_pct}%` : ""}{t.conditions ? ` · ${t.conditions}` : ""}</span>{!archived && <RemoveButton cycleId={cycleId} kind="term" id={String(t.id)} />}</li>)}
            </ul>
          )}
          {!archived && (
            <div className="mt-3 flex flex-col gap-2">
              <details><summary className="cursor-pointer text-sm font-medium">Add a benefit</summary><div className="mt-3"><ChildForm cycleId={cycleId} kind="benefit" /></div></details>
              <details><summary className="cursor-pointer text-sm font-medium">Add funding terms</summary><div className="mt-3"><ChildForm cycleId={cycleId} kind="term" /></div></details>
            </div>
          )}
        </Card>

        <Card title="Eligibility and geography">
          {data.eligibility.length === 0 && data.geography.length === 0 ? <p className="text-fg-muted">No requirements recorded.</p> : (
            <ul className="flex flex-col gap-2">
              {data.eligibility.map((r) => <li key={String(r.id)} className="flex items-start justify-between gap-2"><span><span className="font-medium">{label(String(r.dimension))}</span>: {String(r.description)} <span className="text-fg-muted">({r.mandatory === null ? "mandatory: unknown" : r.mandatory ? "mandatory" : "optional"})</span></span>{!archived && <RemoveButton cycleId={cycleId} kind="eligibility" id={String(r.id)} />}</li>)}
              {data.geography.map((g) => <li key={String(g.id)} className="flex items-start justify-between gap-2"><span><span className="font-medium">{label(String(g.dimension))}</span>: {g.include ? "includes" : "excludes"} {String(g.country_code ?? g.region)}</span>{!archived && <RemoveButton cycleId={cycleId} kind="geography" id={String(g.id)} />}</li>)}
            </ul>
          )}
          {!archived && (
            <div className="mt-3 flex flex-col gap-2">
              <details><summary className="cursor-pointer text-sm font-medium">Add a requirement</summary><div className="mt-3"><ChildForm cycleId={cycleId} kind="eligibility" /></div></details>
              <details><summary className="cursor-pointer text-sm font-medium">Add a geography rule</summary><div className="mt-3"><ChildForm cycleId={cycleId} kind="geography" /></div></details>
            </div>
          )}
        </Card>

        <Card title="Sources and evidence">
          {data.evidence.length === 0 ? <p className="text-fg-muted">No sources attached.</p> : (
            <ul className="flex flex-col gap-2">{data.evidence.map((e) => (
              <li key={String(e.id)}>
                <Link className="font-medium underline-offset-2 hover:underline" href={`/sources/${String(e.source_id)}`}>{String(e.title)}</Link>{" "}
                {e.url ? <a className="break-all underline" href={String(e.url)} rel="noopener noreferrer nofollow" target="_blank">{String(e.url)}</a> : <span className="text-fg-muted">(pasted text)</span>}
                {e.excerpt ? <blockquote className="mt-1 border-l-2 border-line pl-2 text-fg-muted">{String(e.excerpt)}</blockquote> : null}
                <span className="ml-1"><StatusBadge tone={toneForStatus[String(e.verification)] ?? "neutral"}>{label(String(e.verification))}</StatusBadge></span>
              </li>
            ))}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Attach a source</summary><div className="mt-3"><ChildForm cycleId={cycleId} kind="source" /></div></details>}
        </Card>

        <Card title="Other cycles of this programme">
          {data.siblings.length === 0 ? <p className="text-fg-muted">This is the only recorded cycle.</p> : (
            <ul className="flex flex-col gap-1">{data.siblings.map((s) => (
              <li key={String(s.id)}><Link className="underline" href={`/opportunities/${String(s.id)}`}>{String(s.cycle_label)}</Link> · {label(String(s.status))}{s.archived ? " · archived" : ""}</li>
            ))}</ul>
          )}
          {!archived && <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Record a new cycle</summary><div className="mt-3"><AddCycleForm masterId={String(c.master_id)} /></div></details>}
        </Card>
      </div>
      <NotesPanel accountId={accountId} target="opportunity" targetId={cycleId} returnPath={`/opportunities/${cycleId}`} readOnly={archived} />
      <RevisionHistory entity="program_cycle" id={cycleId} title="Change history: this cycle" />
      <RevisionHistory entity="opportunity_master" id={String(c.master_id)} title="Change history: programme" />
    </>
  );
}
