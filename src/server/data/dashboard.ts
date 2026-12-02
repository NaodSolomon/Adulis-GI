// Dashboard metrics (AGI-L1-007), all counted from stored records at request time. Nothing is estimated.
import type { Sql } from "postgres";

export interface DashboardMetrics {
  opportunities: number; open: number; eligible: number; highPriority: number; needsResearch: number; upcoming30: number;
  investors: number; organizations: number; startups: number; applicationsActive: number; submitted: number;
  byStatus: { status: string; n: number }[];
  recent: { kind: string; id: string; title: string; created_at: Date; href: string }[];
  activity: { application_id: string; programme: string; from_status: string | null; to_status: string; at: Date; actor: string | null }[];
}

const TODAY = "(now() at time zone 'Africa/Addis_Ababa')::date";

export async function dashboardMetrics(sql: Sql): Promise<DashboardMetrics> {
  const [[counts], byStatus, recent, activity] = await Promise.all([
    sql<Omit<DashboardMetrics, "byStatus" | "recent" | "activity">[]>`
      select (select count(*) from agi.program_cycle where archived_at is null)::int as opportunities,
             (select count(*) from agi.program_cycle where archived_at is null and status = 'open')::int as open,
             (select count(*) from agi.program_cycle where archived_at is null and eligibility = 'eligible')::int as eligible,
             (select count(*) from agi.program_cycle where archived_at is null and priority = 'high')::int as "highPriority",
             (select count(*) from agi.program_cycle where archived_at is null and needs_research)::int as "needsResearch",
             (select count(distinct e.cycle_id) from agi.calendar_event e join agi.program_cycle c on c.id = e.cycle_id
               where e.kind = 'deadline' and e.archived_at is null and c.archived_at is null
                 and coalesce(e.event_date, (e.starts_at at time zone 'Africa/Addis_Ababa')::date) between ${sql.unsafe(TODAY)} and ${sql.unsafe(TODAY)} + 30)::int as upcoming30,
             (select count(*) from agi.investor where archived_at is null)::int as investors,
             (select count(*) from agi.organization where archived_at is null)::int as organizations,
             (select count(*) from agi.startup where archived_at is null)::int as startups,
             (select count(*) from agi.application where archived_at is null and status not in ('rejected', 'withdrawn', 'declined'))::int as "applicationsActive",
             (select count(distinct application_id) from agi.application_submission)::int as submitted`,
    sql<{ status: string; n: number }[]>`select status::text, count(*)::int as n from agi.application where archived_at is null group by status order by status`,
    sql<DashboardMetrics["recent"]>`
      (select 'Opportunity' as kind, c.id, m.name || ' · ' || c.cycle_label as title, c.created_at, '/opportunities/' || c.id as href
         from agi.program_cycle c join agi.opportunity_master m on m.id = c.master_id where c.archived_at is null order by c.created_at desc limit 5)
      union all (select 'Investor', id, name, created_at, '/investors/' || id from agi.investor where archived_at is null order by created_at desc limit 5)
      union all (select 'Startup', id, name, created_at, '/startups/' || id from agi.startup where archived_at is null order by created_at desc limit 5)
      union all (select 'Source', id, title, created_at, '/sources/' || id from agi.knowledge_source where archived_at is null order by created_at desc limit 5)
      order by created_at desc limit 8`,
    sql<DashboardMetrics["activity"]>`
      select e.application_id, m.name as programme, e.from_status::text, e.to_status::text, e.at, f.email as actor
        from agi.application_status_event e join agi.application a on a.id = e.application_id join agi.program_cycle c on c.id = a.cycle_id
        join agi.opportunity_master m on m.id = c.master_id left join agi.account f on f.id = e.actor_id
       order by e.at desc limit 6`,
  ]);
  return { ...counts!, byStatus, recent, activity };
}
