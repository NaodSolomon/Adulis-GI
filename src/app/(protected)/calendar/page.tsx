import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/feedback";
import { Card, PageHeader } from "@/components/ui/layout";
import {
  daysUntil, DISPLAY_ZONE, monthGrid, monthLabel, parseYearMonth, shiftMonth, timeIn, todayIn, urgency, WEEKDAYS, ymKey,
} from "@/lib/calendar";
import { label } from "@/lib/labels";
import { monthItems, upcomingItems, type CalendarItem } from "@/server/data/calendar";
import { getSql, requireFounderPage } from "@/server/auth/runtime";

export const metadata: Metadata = { title: "Calendar" };
const CELL = 3; // entries shown per day cell; the full month list sits below the grid

const KIND_TONE: Record<string, "danger" | "warning" | "info" | "success" | "neutral"> = {
  deadline: "danger", internal_deadline: "warning", opening: "success", interview: "info", pitch: "info", result: "neutral", program_start: "neutral", program_end: "neutral", other: "neutral",
};

/** What is known about the time: exact (Addis Ababa + original zone) or date only, never an invented closing time. */
function timing(e: CalendarItem): string {
  if (e.precision === "exact" && e.starts_at) {
    const eat = `${timeIn(e.starts_at, DISPLAY_ZONE)} Addis Ababa`;
    return e.source_timezone && e.source_timezone !== DISPLAY_ZONE ? `${eat} (${timeIn(e.starts_at, e.source_timezone)} ${e.source_timezone})` : eat;
  }
  if (e.precision === "month") return "Day not known";
  if (e.precision === "year") return "Month not known";
  return e.kind === "deadline" ? "Date only; closing time not stated" : "Date only";
}

function kindLabel(e: CalendarItem) {
  return e.kind === "internal_deadline" ? "Internal deadline (not official)" : label(e.kind);
}

function Item({ e, compact = false }: { e: CalendarItem; compact?: boolean }) {
  const href = e.kind === "internal_deadline" && e.application_id ? `/applications/${e.application_id}` : `/opportunities/${e.cycle_id}`;
  return (
    <div className={compact ? "text-xs" : "text-sm"}>
      <StatusBadge tone={KIND_TONE[e.kind] ?? "neutral"}>{kindLabel(e)}</StatusBadge>{" "}
      <Link className="font-medium underline-offset-2 hover:underline" href={href}>{e.programme}</Link>
      {!compact && <span className="text-fg-muted"> · {e.cycle_label}{e.title && e.kind !== "internal_deadline" ? ` · ${e.title}` : ""}</span>}
      <span className="block text-fg-muted">{timing(e)}</span>
    </div>
  );
}

function MonthList({ days, byDay, today }: { days: string[]; byDay: Map<string, CalendarItem[]>; today: string }) {
  if (days.length === 0) return <p className="text-fg-muted">Nothing dated this month.</p>;
  return (
    <ul className="flex flex-col gap-3">{days.map((d) => (
      <li key={d}><h3 className="text-sm font-semibold">{d}{d === today ? " (today)" : ""}</h3>
        <ul className="mt-1 flex flex-col gap-2">{byDay.get(d)!.map((e) => <li key={`${e.kind}-${e.id}`}><Item e={e} /></li>)}</ul>
      </li>
    ))}</ul>
  );
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireFounderPage("full", "/calendar");
  const raw = (await searchParams).month;
  const today = todayIn(DISPLAY_ZONE);
  const ym = parseYearMonth(Array.isArray(raw) ? raw[0] : raw, today);
  const sql = getSql()!;
  const UPCOMING = 25;
  const [{ dated, undated }, upcoming] = await Promise.all([monthItems(sql, ym), upcomingItems(sql, today, 60, UPCOMING)]);
  const byDay = new Map<string, CalendarItem[]>();
  for (const e of dated) byDay.set(e.date!, [...(byDay.get(e.date!) ?? []), e]);
  const days = [...byDay.keys()].sort();

  return (
    <>
      <PageHeader title="Calendar" description="Official deadlines, openings, interviews, results and programme dates, plus your internal deadlines. Times are shown in Addis Ababa with the organiser's original zone." />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <section aria-labelledby="month-heading" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="month-heading" className="text-lg font-semibold">{monthLabel(ym)}</h2>
            <nav aria-label="Month" className="flex gap-2">
              <Link className={buttonClass("secondary")} href={`/calendar?month=${ymKey(shiftMonth(ym, -1))}`}>Previous month</Link>
              <Link className={buttonClass("secondary")} href="/calendar">Today</Link>
              <Link className={buttonClass("secondary")} href={`/calendar?month=${ymKey(shiftMonth(ym, 1))}`}>Next month</Link>
            </nav>
          </div>
          {/* Month grid on wide screens; the same items as an agenda list on small screens. */}
          <table className="hidden w-full table-fixed border-collapse md:table">
            <caption className="sr-only">{monthLabel(ym)}, weeks starting Monday</caption>
            <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col" className="border border-line px-1 py-1 text-xs font-medium text-fg-muted">{d}</th>)}</tr></thead>
            <tbody>
              {monthGrid(ym).map((week, w) => (
                <tr key={w}>{week.map((d, i) => (
                  <td key={d ?? `pad-${w}-${i}`} className={`h-24 border border-line p-1 align-top ${d === today ? "bg-accent-soft" : ""}`}>
                    {d && <>
                      <span className="text-xs font-medium" aria-label={d === today ? `${d}, today` : d}>{Number(d.slice(8))}</span>
                      <ul className="mt-1 flex flex-col gap-1">{(byDay.get(d) ?? []).slice(0, CELL).map((e) => <li key={`${e.kind}-${e.id}`}><Item e={e} compact /></li>)}</ul>
                      {(byDay.get(d)?.length ?? 0) > CELL && <span className="text-xs text-fg-muted">+{byDay.get(d)!.length - CELL} more (see the list below)</span>}
                    </>}
                  </td>
                ))}</tr>
              ))}
            </tbody>
          </table>
          <div className="md:hidden"><MonthList days={days} byDay={byDay} today={today} /></div>
          <details className="hidden rounded-lg border border-line bg-surface p-4 md:block">
            <summary className="cursor-pointer font-semibold">All dated items this month ({dated.length})</summary>
            <div className="mt-3"><MonthList days={days} byDay={byDay} today={today} /></div>
          </details>
          <Card title="This period, day not known">
            {undated.length === 0 ? <p className="text-fg-muted">No month- or year-only dates for this period.</p> : (
              <ul className="flex flex-col gap-2">{undated.map((e) => <li key={e.id}><Item e={e} /></li>)}</ul>
            )}
          </Card>
        </section>
        <aside>
          <Card title="Upcoming (next 60 days)">
            {upcoming.length === UPCOMING && <p className="text-xs text-fg-muted">Showing the first {UPCOMING} dated items; use the month view for the rest.</p>}
            {upcoming.length === 0 ? <p className="text-fg-muted">Nothing dated in the next 60 days.</p> : (
              <ol className="flex flex-col gap-3">{upcoming.map((e) => {
                const u = urgency(daysUntil(e.date!, today));
                return <li key={`${e.kind}-${e.id}`} className="flex flex-col gap-1"><span className="text-sm"><span className="font-medium">{e.date}</span> <StatusBadge tone={u.tone}>{u.text}</StatusBadge></span><Item e={e} /></li>;
              })}</ol>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}
