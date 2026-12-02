// Calendar data (AGI-L1-007): cycle events plus application internal deadlines. Exact events are placed on their
// Addis Ababa civil date; date-only events keep their civil date and never gain a time; month/year-only and unknown
// dates are never placed on a specific day.
import type { Sql } from "postgres";
import { monthRange, type YearMonth } from "@/lib/calendar";

export interface CalendarItem {
  id: string;
  kind: string;
  title: string;
  precision: "exact" | "date" | "month" | "year";
  date: string | null; // civil date in Addis Ababa (exact) or as recorded (date); null for month/year precision
  starts_at: Date | null;
  source_timezone: string | null;
  official: boolean;
  cycle_id: string;
  programme: string;
  cycle_label: string;
  application_id: string | null;
}

const ADDIS_DATE = "(e.starts_at at time zone 'Africa/Addis_Ababa')::date";

/** Events whose (Addis) day falls between `start` and `end` inclusive, plus internal application deadlines. */
async function dated(sql: Sql, start: string, end: string, limit?: number): Promise<CalendarItem[]> {
  return sql<CalendarItem[]>`
    select e.id, e.kind::text, e.title, e.date_precision::text as precision,
           coalesce(e.event_date, ${sql.unsafe(ADDIS_DATE)})::text as date, e.starts_at, e.source_timezone, e.is_official as official,
           c.id as cycle_id, m.name as programme, c.cycle_label, e.application_id
      from agi.calendar_event e
      left join agi.application ap on ap.id = e.application_id
      join agi.program_cycle c on c.id = coalesce(e.cycle_id, ap.cycle_id)
      join agi.opportunity_master m on m.id = c.master_id
     where e.archived_at is null and c.archived_at is null
       and ((e.date_precision = 'date' and e.event_date between ${start}::date and ${end}::date)
         or (e.date_precision = 'exact' and ${sql.unsafe(ADDIS_DATE)} between ${start}::date and ${end}::date))
    union all
    select a.id, 'internal_deadline', 'Internal application deadline', 'date', a.internal_deadline::text, null, null, false,
           c.id, m.name, c.cycle_label, a.id
      from agi.application a join agi.program_cycle c on c.id = a.cycle_id join agi.opportunity_master m on m.id = c.master_id
     where a.archived_at is null and c.archived_at is null and a.status not in ('rejected', 'withdrawn', 'declined')
       and a.internal_deadline between ${start}::date and ${end}::date
     order by date, starts_at nulls first, programme
     ${limit ? sql`limit ${limit}` : sql``}`;
}

export async function monthItems(sql: Sql, ym: YearMonth): Promise<{ dated: CalendarItem[]; undated: CalendarItem[] }> {
  const { start, end } = monthRange(ym);
  const [d, undated] = await Promise.all([
    dated(sql, start, end),
    // Known only to the month (or year): listed for the period, never on a day.
    sql<CalendarItem[]>`
      select e.id, e.kind::text, e.title, e.date_precision::text as precision, null as date, null as starts_at, e.source_timezone, e.is_official as official,
             c.id as cycle_id, m.name as programme, c.cycle_label, e.application_id
        from agi.calendar_event e
        left join agi.application ap on ap.id = e.application_id
        join agi.program_cycle c on c.id = coalesce(e.cycle_id, ap.cycle_id)
        join agi.opportunity_master m on m.id = c.master_id
       where e.archived_at is null and c.archived_at is null
         and ((e.date_precision = 'month' and e.event_year = ${ym.year} and e.event_month = ${ym.month})
           or (e.date_precision = 'year' and e.event_year = ${ym.year}))
       order by e.date_precision, m.name`,
  ]);
  return { dated: d, undated };
}

/** The first `limit` upcoming dated items from `today` within `days` days (Addis Ababa civil dates). */
export async function upcomingItems(sql: Sql, today: string, days: number, limit = 25): Promise<CalendarItem[]> {
  const end = new Date(Date.parse(`${today}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
  return dated(sql, today, end, limit);
}
