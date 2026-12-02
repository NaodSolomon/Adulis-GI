// Record change history (AGI-L1-005), read from agi.record_revision. The database writes it (SECURITY DEFINER
// trigger), so it can't be forged or edited. Notes are never captured, so no private text appears here.
import type { Sql } from "postgres";

export const HISTORY_ENTITIES = [
  "organization", "opportunity_master", "program_cycle", "investor", "startup", "funding_transaction", "funding_report", "knowledge_source", "application",
] as const;
export type HistoryEntity = (typeof HISTORY_ENTITIES)[number];

const IGNORED = new Set(["id", "version", "created_at", "created_by", "updated_at", "updated_by", "normalized_name", "search_vector", "archived_by"]);

export interface Change { field: string; from: unknown; to: unknown }
export interface HistoryEntry { version: number; changedAt: Date; by: string | null; created: boolean; changes: Change[] }

/** Newest first: what changed in each version compared with the one before it. */
export function diffRevisions(rows: { version: number; changed_at: Date; by: string | null; snapshot: Record<string, unknown> }[]): HistoryEntry[] {
  const sorted = [...rows].sort((a, b) => a.version - b.version);
  return sorted
    .map((r, i) => {
      const prev = i > 0 ? sorted[i - 1]!.snapshot : null;
      const changes = prev
        ? Object.keys({ ...prev, ...r.snapshot })
            .filter((k) => !IGNORED.has(k) && JSON.stringify(prev[k] ?? null) !== JSON.stringify(r.snapshot[k] ?? null))
            .map((k) => ({ field: k, from: prev[k] ?? null, to: r.snapshot[k] ?? null }))
        : [];
      return { version: r.version, changedAt: r.changed_at, by: r.by, created: !prev, changes };
    })
    .reverse();
}

export async function recordHistory(sql: Sql, entity: HistoryEntity, id: string, limit = 50): Promise<HistoryEntry[]> {
  const rows = await sql<{ version: number; changed_at: Date; by: string | null; snapshot: Record<string, unknown> }[]>`
    select r.version, r.changed_at, a.email as by, r.snapshot from agi.record_revision r left join agi.account a on a.id = r.changed_by
     where r.entity_type = ${entity} and r.entity_id = ${id} order by r.version desc limit ${limit + 1}`;
  return diffRevisions(rows).slice(0, limit);
}
