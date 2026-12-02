# AGI-19 — Development Roadmap and Acceptance Criteria

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Delivery policy and dependency graph
This roadmap implements the approved Level 2 MVP with basic application tracking, investor/startup directories and funding intelligence. All AGI-02 P0 requirements remain mandatory. Build a vertical manual workflow before AI and automation. Security, data integrity, backups and budget control are foundational. Release by evidence, not calendar deadlines or percentage of code written. No autonomous discovery, interactive Telegram, user-facing export, CRM or advanced application writing in MVP. All provider-dependent decisions must pass AGI-18 or be explicitly revised by founders.

Dependency graph: P0 reconciliation + infrastructure proof -> P1 foundation -> P2 manual library/profile -> P3 ingestion/evidence -> P4 matching -> P5 calendar/notification -> P6 dashboard/search/application -> P7 investor/startup/trends -> P8 assistant/monitoring -> P9 release verification. P5 basic calendar can begin from P2 event model; final reminders depend on versioned source changes. Each phase includes UI, API, DB, tests and docs for its slice; no separate untested backend or frontend release. A private prototype may be deployed for review only with synthetic data and access control.

## 2. Phase 0 — reconcile and prove feasibility (WO-00A/B)
Inputs: AGI-01–20, founder decisions and provider docs. Produce canonical requirement matrix, decision register, conflict log, consolidated schema mapping AGI-05 against AGI-06–13 extensions, and route/API inventory. Resolve discrepancy in record grain (1,000 opportunities vs cycles) by testing at least 1,000 masters plus associated cycles; proposed conservative sizing, founder review required. Verify scoring/confidence semantics, investor rubric, date precision, notification offsets and English-only scope. Freeze versioned baseline; any disagreement becomes issue, not silent choice. WO-00B runs isolated provider proof from AGI-18: no paid activation, record actual plan/region, auth, DB, worker/scheduler, storage, mail, bot, AI credit and backup feasibility. If blocked, continue local implementation only and flag production gate.

Acceptance: requirement IDs mapped to owner/phase/tests; no unresolved schema contradictions before migrations; approved architecture decisions; no production credentials committed; explicit evidence for each provider or blocker. Outputs docs/decisions, docs/traceability.csv, schema reconciliation and cost register. Gate G0 founder approval of proposed stack and unresolved business defaults; no irreversible migrations before approval.

## 3. Phase 1 — foundation and security (WO-01A–C)
WO-01A initializes private independent repository, pinned Node/pnpm, TypeScript strict, Next.js, domain/services/db/contracts/adapters/ui boundaries, Docker local PostgreSQL, lint/typecheck/test/build CI. WO-01B defines migration role and initial identity, audit, settings, invitations, account registry and auth adapter. WO-01C implements secured responsive shell, login, verify/reset, invite redemption, equal roles, owner policy, health and recovery primitives. Establish fixture generator and tests; no public signup. Configure storage adapter and mock providers; CI uses fake credentials.

Acceptance: fresh install/migrate/seed/build from one SHA; AUTH-01–04 and ADM base tests pass, concurrent fourth invite denied, revoked session blocked, no secrets in browser, private routes inventoried, audit protected. Verify three account access with synthetic data and both desktop/mobile shell. G1: security foundation review and approved migration SQL.

## 4. Phase 2 — manual company and opportunity workflow (WO-02A–C)
WO-02A implements versioned profile, controlled taxonomy (20 labels), entity identity, program master/cycle, terms, benefits, requirements, evidence references and date model. WO-02B builds authorized CRUD, detail/edit, source attachment, archive/trash/restore, revision history and manual calendar event display. WO-02C implements library table/card, filtering, search, bookmarks, saved searches and comparison skeleton; seed realistic fixtures. Unknown is explicit; no AI dependency. Track user-specific versus shared resources.

Acceptance: PRO-01–02, OPP-01–03 and relevant OPP-04/05 paths; multi-category record counted once, annual cycles separate, manual edit and restore maintain relations; 1,000 masters seed passes query tests. Founder can sign in, create source and cycle, inspect evidence, set deadline and bookmark without Claude. G2 vertical slice approved before AI writes.

## 5. Phase 3 — ingestion and AI foundation (WO-03A–D)
WO-03A builds durable jobs/leases, batch and per-item progress, idempotency, bounded retries, cancellation, budget pause, source snapshots and private object access. WO-03B implements safe URL fetching, directory scopes and parsers for approved input formats, limits and quarantine. WO-03C creates provider adapter, P01–P04/P10 prompt contracts, versioned schema, evidence validation, budget reservation, fake provider and optional live synthetic smoke. WO-03D adds dedup, claims/conflict resolution, auto-publication as extracted, founder edits and revision protection. No autonomous discovery.

Acceptance: ING-01–07/09, AIQ relevant fixtures, exact replay no duplicate, partial batch retains completed items, source conflict visible, invalid extraction quarantined, citations resolve, private data/injection tests pass. At least 50 gold fixtures established and preliminary AI quality report; if API credit absent, fake-only tests do not constitute live integration acceptance. G3 source-to-published record reproducible.

## 6. Phase 4 — eligibility and recommendation (WO-04A–C)
Implement typed mandatory rules, separate policy compatibility, future fit, versioned 11-criterion relevance and confidence calculation, risk/effort/competitiveness labels and reasoned overrides. P05 proposes inputs with evidence; domain calculates deterministic scores. Recompute on profile, source, rule or rubric revision. Store assessment inputs/version and route recommendation view; unknown never treated as eligible. Preserve all global opportunities even when ineligible.

Acceptance: MAT-01–04, AGI-08 worked cases, equity boundary, missing data/confidence, stale assessment and override provenance. Score reproduces from inputs; weights sum 100; no unsupported acceptance rate. G4 founder validates rubric, proposed confidence cutoff and examples before production recommendations.

## 7. Phase 5 — calendar and notification (WO-05A–C)
Implement Gregorian/Ethiopian conversion with independent fixtures, original precision/zone, week/month/year, filters, urgency, internal events, rolling/unknown/predicted statuses. Add reminder schedule 60/30/14/7/3/1 days, transactional outbox, revision cancellation, catch-up, preferences and persistent in-app inbox. Add email and notification-only Telegram with private binding; test provider failures and ambiguous delivery. Historical forecasting requires comparable cycles and clear prediction labels. Scheduler uses approved bounded runner and health monitoring.

Acceptance: CAL-01–03, NOT-01–02, date-only no fabricated cutoff, DST and Ethiopian fixtures, deadline extension suppresses old reminders, no duplicate logical reminder, opt-out/revoke enforced. Real synthetic delivery to all three test recipients and measured scheduler behavior; no interactive bot. G5 channel and deadline sign-off; no claim of reliable delivery until live proof.

## 8. Phase 6 — workflow, search and dashboard (WO-06A–C)
Complete canonical application per cycle, stage transitions/history, founder assignment, tasks/checklists, internal deadlines, comments/private notes, attachments, manual submission and outcome. Complete Kanban/library views, comparison, global authorized search, saved filters and watchlist. Build dashboard metric queries and drilldowns from canonical grain; distinguish potential vs secured funding and unknown amounts; complete light/dark responsive UI and accessibility states. Implement admin usage, audit, trash and backup controls without user-facing data exports.

Acceptance: APP-01–03, OPP-04/05, UX-01–04, MET-01, relevant ADM; stage cannot be auto-submitted, duplicate application prevented, dashboard figures reconcile to underlying queries, private notes excluded from others' search. G6 founder reviews workflow and responsive UI.

## 9. Phase 7 — market intelligence (WO-07A–C)
Investor/organization directory includes all approved types, public contacts, mandates, portfolio, current/future fit and separate proposed rubric. Startup directory includes all industries, funding and participation links, failed/acquired statuses, source-backed lessons. Funding market module stores published observations separately from AGI-observed transactions, comparable period/currency/scope, report history and monthly/quarterly/annual views. Implement P06–P08 with explicit limitations and evidence. Preserve raw amounts, FX source/date and unknown values; do not sum incompatible statistics. Advanced startup comparison and CRM deferred per AGI-11/12.

Acceptance: INV/STU/TRN P0 rows, portfolio and rounds dedup, no inferred eligibility from unrelated geography, causal claims rejected, market totals/mean/median reconcile; historical report accessible. G7 analytical review of actual fixture calculations and source citations.

## 10. Phase 8 — assistant, monitoring and recovery (WO-08A–C)
Implement P09 read-only cited assistant, authorized retrieval, thread privacy and abstention; use SQL for factual aggregations. Complete weekly submitted-source monitoring, content hash skip, new cycles, extension/cancellation, reevaluation/outbox, weekly summary. Implement daily backup where supported and independent weekly copy, on-demand export restricted to recovery, restore runbook, quota and provider status. Add operational dashboard and manual fallback. Do not introduce interactive Telegram or autonomous research.

Acceptance: AI-01, ING-08, remaining ADM/NFR; 20 assistant gold queries and AI evaluation gates, unchanged source makes no AI call, changed source retains revision, recovery verified with objects/FKs/roles, no notification replay after restore. G8 operational readiness with measured provider evidence.

## 11. Phase 9 — full MVP release (WO-09A–C)
Run all AGI-17 suites from one candidate SHA including fresh and upgrade migrations, contract tests, load, browser/accessibility, security negative tests, live provider tests, restore and UAT. Record actual results, defects, risk decisions, cost proof and limitations. Fix failures on separate reviewed branch, rerun affected plus full mandatory release suite. Deploy pinned artifact after founder approval; verify private access, scheduler, real integrations, backup and health; prepare rollback and monitor first real usage. Do not merge or deploy without explicit authorization. If cost/worker/email/backup fails, label not production-ready, not completed MVP.

| Gate | Required evidence |
| --- | --- |
| G9 functional | All P0 mapped tests pass; no unexecuted mandatory checks; founder UAT exact SHA |
| G9 security | SEC-G1–5 pass; zero S0/S1 or exploitable high findings; private access and source security |
| G9 quality | AI gold gates, p95 targets or approved revised targets, reliable reminder catch-up, accessibility review |
| G9 operations | Restore tested, provider terms/quota verified, zero incremental cost configuration, no automatic overage |
| G9 governance | Signed decision register, release notes, known limitations, rollback and founder approval |

## 12. Future releases and work order governance
After MVP: advanced reusable documents/answers, AI application drafting and rejection analysis (human submission only); investor CRM; independent discovery agent only after scope approval; advanced startup comparisons and analytics; optional interactive Telegram and exports only if approved. Each requires new PRD/architecture/security/cost review and acceptance. No speculative implementation that complicates MVP.

Each work order contains ID, goal, source requirements, dependencies, allowed paths, forbidden scope, migrations, API/UI changes, tests, evidence, rollback, open questions and exit gate. Report status as not started/in progress/blocked/ready for review/accepted; do not call a phase complete with partial tests. Proposed branch per WO, protected main, PR review by founder delegate without unequal product permissions. Roadmap is dependency-based; effort estimates not supplied because repo, provider proof and developer capacity are not measured. No implementation or tests executed.
