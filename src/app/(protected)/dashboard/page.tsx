import type { Metadata } from "next";
import Link from "next/link";
import { Notice, StatusBadge } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import { statusTone } from "@/lib/application-rules";
import { daysUntil, DISPLAY_ZONE, todayIn, urgency } from "@/lib/calendar";
import { label } from "@/lib/labels";
import { upcomingItems } from "@/server/data/calendar";
import { dashboardMetrics } from "@/server/data/dashboard";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Dashboard" };

function Metric({ value, text, href }: { value: number; text: string; href: string }) {
  return (
    <Link href={href} className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-4 hover:border-accent">
      <span className="text-2xl font-semibold tabular-nums text-fg">{value.toLocaleString("en-US")}</span>
      <span className="text-sm text-fg-muted">{text}</span>
    </Link>
  );
}

export default async function DashboardPage() {
  await requireFounderPage("full", "/dashboard");
  const sql = getSql()!;
  const today = todayIn(DISPLAY_ZONE);
  const [m, upcoming] = await Promise.all([dashboardMetrics(sql), upcomingItems(sql, today, 30)]);
  const deadlines = upcoming.filter((e) => e.kind === "deadline" || e.kind === "internal_deadline").slice(0, 8);
  return (
    <>
      <PageHeader title="Dashboard" description="Counts are calculated from the records stored in AGI right now. Nothing is estimated." />
      <Notice tone="warning" title="Pre-release build">
        Don&apos;t store real confidential business data yet. The release gates for production data haven&apos;t passed.
      </Notice>
      <section aria-label="Opportunity metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Metric value={m.opportunities} text="Opportunities collected" href="/opportunities" />
        <Metric value={m.open} text="Open" href="/opportunities?status=open" />
        <Metric value={m.eligible} text="Assessed as eligible" href="/opportunities?eligibility=eligible" />
        <Metric value={m.highPriority} text="High priority" href="/opportunities?priority=high" />
        <Metric value={m.upcoming30} text="With a deadline in 30 days" href="/opportunities?deadline=30" />
        <Metric value={m.needsResearch} text="Need further research" href="/opportunities" />
      </section>
      <section aria-label="Directory and application metrics" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Metric value={m.investors} text="Investors" href="/investors" />
        <Metric value={m.organizations} text="Organizations" href="/organizations" />
        <Metric value={m.startups} text="Startups" href="/startups" />
        <Metric value={m.applicationsActive} text="Active applications" href="/applications" />
        <Metric value={m.submitted} text="Applications with a recorded submission" href="/applications" />
      </section>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Upcoming deadlines (30 days)">
          {deadlines.length === 0 ? <p className="text-fg-muted">No dated deadlines in the next 30 days.</p> : (
            <ul className="flex flex-col gap-2">{deadlines.map((e) => {
              const u = urgency(daysUntil(e.date!, today));
              const href = e.kind === "internal_deadline" && e.application_id ? `/applications/${e.application_id}` : `/opportunities/${e.cycle_id}`;
              return (
                <li key={`${e.kind}-${e.id}`} className="text-sm">
                  <StatusBadge tone={u.tone}>{u.text}</StatusBadge> <Link className="font-medium underline-offset-2 hover:underline" href={href}>{e.programme}</Link>
                  <span className="block text-fg-muted">{e.date} · {e.kind === "internal_deadline" ? "internal deadline (not official)" : e.precision === "exact" ? "official deadline" : "official deadline, date only"}</span>
                </li>
              );
            })}</ul>
          )}
          <Link className="text-sm underline" href="/calendar">Open the calendar</Link>
        </Card>
        <Card title="Application activity">
          {m.byStatus.length === 0 ? <p className="text-fg-muted">No applications tracked yet.</p> : (
            <p className="flex flex-wrap gap-2">{m.byStatus.map((s) => <StatusBadge key={s.status} tone={statusTone[s.status] ?? "neutral"}>{label(s.status)}: {s.n}</StatusBadge>)}</p>
          )}
          {m.activity.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">{m.activity.map((a) => (
              <li key={`${a.application_id}-${a.at.toISOString()}-${a.to_status}`}><Link className="underline-offset-2 hover:underline" href={`/applications/${a.application_id}`}>{a.programme}</Link>: {a.from_status ? `${label(a.from_status)} → ` : ""}{label(a.to_status)} <span className="text-fg-muted">· {a.at.toISOString().slice(0, 10)} · {a.actor}</span></li>
            ))}</ul>
          )}
        </Card>
        <Card title="Recently added">
          {m.recent.length === 0 ? <p className="text-fg-muted">Nothing recorded yet. Figures here come only from records you enter.</p> : (
            <ul className="flex flex-col gap-1 text-sm">{m.recent.map((r) => (
              <li key={`${r.kind}-${r.id}`}><span className="text-fg-muted">{r.kind}:</span> <Link className="underline-offset-2 hover:underline" href={r.href}>{r.title}</Link> <span className="text-fg-muted">· {r.created_at.toISOString().slice(0, 10)}</span></li>
            ))}</ul>
          )}
        </Card>
      </div>
    </>
  );
}
