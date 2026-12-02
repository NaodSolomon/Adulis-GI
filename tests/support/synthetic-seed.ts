// Deterministic SYNTHETIC dataset for the AGI-L1-008 release-candidate verification (AGI-17 benchmark shape):
// 1,000+ opportunity masters with cycles and related intelligence, directories, applications, notes and watchlists.
// Bulk inserts run as the owner role, so every CHECK, trigger and foreign key still applies. Test-only.
import type { Sql } from "postgres";

/** Small seeded PRNG (mulberry32) so every run produces the same data. */
export function prng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)]!;
  const sample = <T>(xs: readonly T[], n: number): T[] => [...xs].sort(() => next() - 0.5).slice(0, n);
  return { next, int, pick, sample };
}

const COUNTRIES = ["ET", "KE", "NG", "GH", "RW", "ZA", "EG", "UG", "US", "GB", "FR", "DE"] as const;
const STATUSES = ["upcoming", "open", "closed", "rolling", "cancelled", "unknown"] as const;
const VERIF = ["unverified", "partially_verified", "verified", "disputed"] as const;
const PRIORITY = ["high", "medium", "low", "none"] as const;
const ELIG = ["eligible", "conditionally_eligible", "ineligible", "future_eligible", "unknown"] as const;
const ATT = ["remote", "in_person", "hybrid", "unknown"] as const;
const STAGES = ["idea", "pre_seed", "seed", "series_a", "series_b", "series_c_plus", "growth"] as const;
const BENEFITS = ["grant", "equity_investment", "loan", "prize", "in_kind", "services", "technology_credits"] as const;
const MECH = ["none", "equity", "safe", "convertible_note", "loan", "grant", "unknown"] as const;
const ZONES = ["Africa/Addis_Ababa", "Europe/London", "America/New_York", "Africa/Lagos", "Europe/Paris"] as const;

export interface SeedSummary { masters: number; cycles: number; organizations: number; investors: number; startups: number; transactions: number; reports: number; sources: number; applications: number; notes: number; watchlist: number; events: number }

const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);

/** Populates a migrated, empty database. `founders` are account ids (the first is used as creator). */
export async function seedSynthetic(owner: Sql, founders: string[], opts: { masters?: number; seed?: number } = {}): Promise<SeedSummary> {
  const r = prng(opts.seed ?? 20261202);
  const nMasters = opts.masters ?? 1000;
  const actor = founders[0]!;
  const id = () => crypto.randomUUID();
  const ins = (table: string, rows: Record<string, unknown>[]) => {
    if (!rows.length) return Promise.resolve();
    const cols = Object.keys(rows[0]!).map((c) => `"${c}"`).join(", ");
    return owner.unsafe(`insert into agi.${table} (${cols}) select ${cols} from json_populate_recordset(null::agi.${table}, $1::json)`, [JSON.stringify(rows)] as never);
  };
  const bulk = async (table: string, rows: Record<string, unknown>[]) => { for (let i = 0; i < rows.length; i += 1000) await ins(table, rows.slice(i, i + 1000)); };

  // Rows go through json_populate_recordset, so omitted columns must be given explicitly where a DEFAULT matters.
  const now = new Date().toISOString();
  const base = { version: 1, created_at: now, updated_at: now, created_by: actor, updated_by: null, archived_at: null, archived_by: null };

  const orgs = Array.from({ length: 200 }, (_, i) => ({ ...base, id: id(), name: `Synthetic Organization ${String(i + 1).padStart(3, "0")}`, org_type: r.pick(["company", "investor_firm", "government", "ngo", "university", "development_institution", "accelerator_operator"]), website: null, country_code: r.pick(COUNTRIES), description: null }));
  await bulk("organization", orgs);

  const masters = Array.from({ length: nMasters }, (_, i) => ({ ...base, id: id(), name: `Synthetic Programme ${String(i + 1).padStart(4, "0")}`, organizer_id: r.next() < 0.8 ? r.pick(orgs).id : null, official_url: `https://example.invalid/programme/${i + 1}`, description: "Synthetic programme description for capacity testing.", recurrence: r.pick(["one_time", "recurring", "rolling", "unknown"]) }));
  await bulk("opportunity_master", masters);

  const cycles: Record<string, unknown>[] = [];
  for (const m of masters) {
    const n = r.next() < 0.5 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      cycles.push({ ...base, id: id(), master_id: m.id, cycle_label: `Cycle ${2026 + k}`, status: r.pick(STATUSES), verification: r.pick(VERIF), priority: r.pick(PRIORITY), eligibility: r.pick(ELIG), attendance: r.pick(ATT), relocation: "unknown", application_url: null, official_url: null, duration_days: r.next() < 0.5 ? r.int(30, 180) : null, summary: "Synthetic cycle summary.", eligibility_notes: null, participation_requirements: null, selection_process: null, needs_research: r.next() < 0.3, eligible_stages: r.next() < 0.6 ? r.sample(STAGES, r.int(1, 3)) : [] });
    }
  }
  await bulk("program_cycle", cycles);
  const cycleIds = cycles.map((c) => c.id as string);

  await bulk("cycle_category", cycles.map((c) => ({ cycle_id: c.id, category_code: `CAT-${String(r.int(1, 20)).padStart(2, "0")}`, is_primary: true })));
  await bulk("cycle_geography", cycles.flatMap((c) => r.sample(COUNTRIES, r.int(1, 2)).map((cc) => ({ id: id(), cycle_id: c.id, dimension: "applicant", country_code: cc, region: null, include: true }))));
  await bulk("benefit", cycles.flatMap((c) => Array.from({ length: r.int(0, 2) }, () => {
    const amount = r.next() < 0.7;
    return { id: id(), cycle_id: c.id, kind: r.pick(BENEFITS), amount_kind: amount ? "up_to" : "unknown", amount_min: null, amount_max: amount ? r.int(5, 500) * 1000 : null, currency: amount ? r.pick(["USD", "EUR", "ETB"]) : null, description: null };
  })));
  await bulk("financial_term", cycles.filter(() => r.next() < 0.6).map((c) => {
    const mech = r.pick(MECH);
    const eq = mech === "equity" || mech === "safe" || mech === "convertible_note";
    return { id: id(), cycle_id: c.id, mechanism: mech, equity_min_pct: eq ? r.int(1, 5) : null, equity_max_pct: eq ? r.int(6, 12) : null, interest_pct: null, currency: null, conditions: null };
  }));
  const events: Record<string, unknown>[] = [];
  for (const c of cycles) {
    const roll = r.next();
    const ev = { ...base, id: id(), cycle_id: c.id, application_id: null, kind: "deadline", title: "Application deadline", starts_at: null, event_date: null, event_year: null, event_month: null, source_timezone: null, is_official: true, note: null };
    if (roll < 0.6) events.push({ ...ev, date_precision: "date", event_date: day(r.int(-60, 180)) });
    else if (roll < 0.75) events.push({ ...ev, date_precision: "exact", starts_at: new Date(Date.now() + r.int(1, 120) * 864e5).toISOString(), source_timezone: r.pick(ZONES) });
    else if (roll < 0.85) events.push({ ...ev, date_precision: "month", event_year: 2027, event_month: r.int(1, 12) });
    if (r.next() < 0.3) events.push({ ...ev, id: id(), kind: "opening", title: "Applications open", date_precision: "date", event_date: day(r.int(-30, 90)) });
  }
  await bulk("calendar_event", events);

  const sources = cycles.map((c, i) => ({ ...base, id: id(), kind: "url", title: `Synthetic source ${i + 1}`, url: `https://example.invalid/source/${i + 1}`, publisher: null, verification: r.pick(VERIF), current_revision: 1, cycle: c.id }));
  await bulk("knowledge_source", sources.map((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== "cycle"))));
  const revisions = sources.map((s) => ({ id: id(), source_id: s.id, revision: 1, content_text: "Synthetic call text.", content_sha256: null, observed_on: day(-r.int(0, 60)), note: null, created_by: actor, created_at: now }));
  await bulk("source_revision", revisions);
  await bulk("evidence", sources.map((s, i) => ({ id: id(), source_id: s.id, source_revision_id: revisions[i]!.id, excerpt: "Synthetic excerpt.", locator: null, observed_on: null, verification: "unverified", cycle_id: s.cycle, master_id: null, organization_id: null, investor_id: null, startup_id: null, transaction_id: null, report_id: null, created_by: actor, created_at: now, archived_at: null })));

  const investors = Array.from({ length: 300 }, (_, i) => ({ ...base, id: id(), name: `Synthetic Investor ${String(i + 1).padStart(3, "0")}`, investor_type: r.pick(["venture_capital", "angel", "impact_fund", "development_finance", "corporate_vc", "unknown"]), organization_id: r.next() < 0.5 ? r.pick(orgs).id : null, thesis: "Synthetic thesis.", website: null, check_min: null, check_max: null, currency: null }));
  await bulk("investor", investors);
  const startups = Array.from({ length: 150 }, (_, i) => ({ ...base, id: id(), name: `Synthetic Startup ${String(i + 1).padStart(3, "0")}`, website: null, founded_year: r.int(2012, 2025), country_code: r.pick(COUNTRIES), sector: r.pick(["commerce", "logistics", "fintech", "agritech"]), description: null, business_model: null, operating_status: r.pick(["active", "inactive", "acquired", "shut_down", "unknown"]), funding_stage: r.pick(STAGES), relevance: r.pick(["high", "medium", "low", "unknown"]) }));
  await bulk("startup", startups);
  const transactions = startups.flatMap((s) => Array.from({ length: r.int(0, 2) }, () => ({ ...base, id: id(), startup_id: s.id, kind: r.pick(["equity", "grant", "debt", "unknown"]), stage: r.pick(STAGES), status: r.pick(["announced", "closed", "unknown"]), amount: r.next() < 0.6 ? r.int(50, 5000) * 1000 : null, currency: "USD", amount_basis: "standalone", announced_on: day(-r.int(30, 1500)), date_precision: "date", cycle_id: null, supersedes_id: null, description: null })));
  await bulk("funding_transaction", transactions.map((t) => (t.amount === null ? { ...t, currency: null, amount_basis: "unknown" } : t)));
  await bulk("transaction_participant", transactions.flatMap((t) => r.sample(investors, r.int(1, 3)).map((v, k) => ({ transaction_id: t.id, investor_id: v.id, role: k === 0 ? "lead" : "participant", disclosed_amount: null }))));
  const reports = Array.from({ length: 40 }, (_, i) => ({ ...base, id: id(), title: `Synthetic Funding Report ${i + 1}`, publisher_id: r.pick(orgs).id, published_on: day(-r.int(30, 900)), period_start: null, period_end: null, methodology: "Synthetic methodology.", url: null, report_status: "current", supersedes_id: null }));
  await bulk("funding_report", reports);
  await bulk("report_statistic", reports.flatMap((rep) => Array.from({ length: 3 }, (_, k) => ({ id: id(), report_id: rep.id, metric: `Synthetic metric ${k + 1}`, value: r.int(1, 999), unit: "deals", currency: null, period_start: null, period_end: null, scope: null }))));

  // Applications with consistent histories: submitted-or-later statuses always have a submission record.
  const appCycles = r.sample(cycleIds, 150);
  const chain = ["shortlisted", "preparing", "ready", "submitted", "interview", "accepted"] as const;
  const apps: Record<string, unknown>[] = [];
  const appEvents: Record<string, unknown>[] = [];
  const subs: Record<string, unknown>[] = [];
  for (const cid of appCycles) {
    const depth = r.int(0, chain.length - 1);
    const appId = id();
    apps.push({ ...base, id: appId, cycle_id: cid, status: chain[depth], assignee_id: r.pick(founders), internal_deadline: r.next() < 0.5 ? day(r.int(1, 60)) : null, notes: null });
    for (let k = 0; k <= depth; k++) appEvents.push({ id: id(), application_id: appId, from_status: k ? chain[k - 1] : null, to_status: chain[k], actor_id: r.pick(founders), reason: null, at: now });
    if (depth >= 3) subs.push({ id: id(), application_id: appId, submitted_on: day(-r.int(1, 30)), reference: `SYN-${appId.slice(0, 6)}`, recorded_by: actor, recorded_at: now });
  }
  await bulk("application", apps);
  await bulk("application_status_event", appEvents);
  await bulk("application_submission", subs);

  // Notes and watchlists are FORCE-RLS: insert as each founder.
  let notes = 0;
  let watch = 0;
  for (const f of founders) {
    await owner.begin(async (tx) => {
      await tx`select set_config('agi.account_id', ${f}, true)`;
      const rows = r.sample(cycleIds, 60).map((cid, k) => ({ id: id(), author_id: f, visibility: k < 40 ? "private" : "shared", body: `${k < 40 ? "SYNTHETIC-PRIVATE" : "Synthetic shared"} note ${k} by ${f.slice(0, 8)}`, cycle_id: cid, master_id: null, organization_id: null, investor_id: null, startup_id: null, report_id: null, source_id: null, application_id: null, ...base, created_by: f }));
      const cols = Object.keys(rows[0]!).map((c) => `"${c}"`).join(", ");
      await tx.unsafe(`insert into agi.note (${cols}) select ${cols} from json_populate_recordset(null::agi.note, $1::json)`, [JSON.stringify(rows)] as never);
      const w = r.sample(cycleIds, 30).map((cid) => ({ account_id: f, cycle_id: cid, created_at: now }));
      await tx.unsafe(`insert into agi.watchlist_entry (account_id, cycle_id, created_at) select account_id, cycle_id, created_at from json_populate_recordset(null::agi.watchlist_entry, $1::json)`, [JSON.stringify(w)] as never);
      notes += rows.length;
      watch += w.length;
    });
  }
  return { masters: masters.length, cycles: cycles.length, organizations: orgs.length, investors: investors.length, startups: startups.length, transactions: transactions.length, reports: reports.length, sources: sources.length, applications: apps.length, notes, watchlist: watch, events: events.length };
}
