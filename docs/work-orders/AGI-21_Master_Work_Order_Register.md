# AGI-21 — Master Work Order Register

Version 2.0 candidate • 2 December 2026 • Adulis Growth Intelligence

Repository: https://github.com/NaodSolomon/Adulis-GI.git

## Authority and launch boundary
The founder's launch-first directive replaces the old all-Level-2 MVP gate. Retain AGI-01–20 and the Phase 0 reconciliation as historical specifications; use this register for sequencing. Explicit founder requirements and security/data integrity obligations take precedence; proposed engineering defaults still need approval. Level 0 establishes the foundation; Level 1 is Release 1.0. Levels 2–6 are incremental releases, not launch blockers. Do not implement a later order without explicit authorization. Only AGI-L0-001 is proposed for immediate execution.

Repository inspection on 2 December: GitHub returned public visibility, size 0, default branch main, and an empty branch list. Before uploading any internal material, the owner must make it private and the agent must verify it. The initial commit requires special bootstrap handling; do not invent a base SHA or pretend a PR exists for an unborn branch.

## Common execution contract
Use strict TypeScript, Node LTS, Next.js App Router, React, Tailwind, PostgreSQL, Drizzle, Zod, pnpm, Vitest, Playwright and GitHub Actions as proposed defaults; confirm compatible versions and current provider terms. No paid resources, API use, cloud provisioning, branch protection changes, production deployment, destructive migrations or external submissions without specific authorization. Keep future modules unimplemented; no mock presented as live. Use synthetic fixtures only outside production. Preserve source evidence, immutable identifiers and history, distinguish unknown from zero/false, date-only from exact time, manual from AI and recommended from submitted. Every work order includes tests, documentation, rollback, and cost/security impact review. Do not weaken tests or report unexecuted checks as passes.

For each order: inspect HEAD and remote, verify approved dependency gates, record scope/assumptions, implement on a work-order branch (unborn repository exception requires explicit first-push approval), run tests, commit locally, report exact SHA and diff, await permission to push/merge/deploy. If blocked, record evidence and stop affected action; safe local tasks may continue. No automatic progression. Default dependencies: previous order in same level, plus prior level gate; explicitly noted early prerequisites may be satisfied in isolation. All statuses initially Planned / Not executed. Model assignments are recommendations: latest available Opus for architecture, security and reasoning; Sonnet for bounded implementation. Use high effort unless a specific review merits more. Verify actual model with /status. Claude Code subscription use is separate from deployed API credits.

## Cross-level acceptance and data preservation
Every release requires exact candidate SHA, applicable unit/integration/browser/security checks, migration compatibility, verified restore and rollback for changed storage, no critical security/privacy/integrity defects, and founder approval. Proposed baseline: 1,000 opportunity masters and associated cycles, three concurrent founders, measured warm p95 <=2s for list/search; confirm in Level 1. RPO 24h/RTO 4h proposed; independent weekly encrypted backup plus daily where supported; any exception must be explicitly accepted. No claim of 24/7 SLA or $0 feasibility until provider proof. Preserve existing records through every upgrade; no reset of production database. Later QA targets and scoring defaults remain proposals pending approval.

## Level 0 — Secure foundation

A private, deployable application foundation; no live business data yet.

Specifications: AGI-01–05,14–20 (ranges refer to AGI document IDs).

### AGI-L0-001 — Repository bootstrap and targeted reconciliation

Dependency: Founder authorization; private repo verification before upload. Model: Opus / high. Status: Planned.

Scope: Inspect remote and local state; preserve AGI-01–20 and reconciliation, establish precedence, CLAUDE.md, work-order tracker, minimal Next.js/TypeScript/pnpm scaffold, CI and environment examples; no provider provisioning.

Acceptance: Private visibility confirmed before upload; clean install, lint, typecheck, unit smoke and build pass; initial commit procedure recorded; no secrets or future modules.

### AGI-L0-002 — Hosting, database and authentication feasibility

Dependency: AGI-L0-001. Model: Opus / high. Status: Planned.

Scope: Compare compliant $0 host/PostgreSQL/auth/storage options; document terms, quotas, sleep, TLS, email/MFA, environments and backup; local disposable proof, remote proof only with permission.

Acceptance: Dated official evidence plus local connectivity and migration proof; live tests separated; provider decision and unresolved blockers recorded; no paid resources.

### AGI-L0-003 — Authentication and authorization

Dependency: AGI-L0-002. Model: Opus / high. Status: Planned.

Scope: Implement managed auth, verified invitation-only founders, atomic three-seat limit, equal business permissions, recovery, MFA, session revocation, protected routes and audit events.

Acceptance: Unauthenticated, uninvited, expired, revoked and fourth-seat requests denied including concurrent reservations; reset and MFA tested; no client-only auth.

### AGI-L0-004 — Application shell and design system

Dependency: AGI-L0-003. Model: Sonnet / high. Status: Planned.

Scope: Responsive English enterprise layout, light/dark, protected navigation, accessibility, error/empty states; future destinations hidden or clearly unavailable.

Acceptance: Keyboard and mobile tests, authenticated routing, no fake production data or exposed cache; WCAG AA checks for implemented surfaces.

### AGI-L0-005 — Foundation release gate

Dependency: AGI-L0-004. Model: Opus / high. Status: Planned.

Scope: Verify isolated environments, TLS, backup/restore procedure, dependency and secret checks, audit permissions, smoke tests, provider evidence; produce readiness report.

Acceptance: All applicable security gates pass; restore demonstrated on isolated target; no real data until Level 1 gate; founder accepts remaining noncritical limitations.

## Level 1 — Manual intelligence library

First operational release; collect and preserve data immediately.

Specifications: AGI-01–06,09–17,19–20 (ranges refer to AGI document IDs).

### AGI-L1-001 — Core intelligence schema

Dependency: Level 0 release gate. Model: Opus / high. Status: Planned.

Scope: Implement master/cycle, organizations, categories, investors, startups, reports, evidence, notes, applications and company profile; stable IDs, constraints and migrations.

Acceptance: Fresh install and upgrade tested; no duplicate canonical cycles; nullable unknown values, historical dates, provenance, audit and archive integrity.

### AGI-L1-002 — Opportunity library and quick capture

Dependency: AGI-L1-001. Model: Sonnet / high. Status: Planned.

Scope: Minimal capture title/source with optional category/deadline, complete editable profile, all 20 categories, global coverage, list/detail and canonical cycle linkage.

Acceptance: Capture incomplete record in one short form; full edit, archive/restore, concurrent update detection; no required invented data.

### AGI-L1-003 — Investor and organization directories

Dependency: AGI-L1-002. Model: Sonnet / high. Status: Planned.

Scope: Manual profiles, types, thesis, geography, stage, check sizes, contact channels, portfolio links and evidence.

Acceptance: CRUD/search, distinct investor/org identities, unknown values and portfolio evidence preserved.

### AGI-L1-004 — Startup and funding report directories

Dependency: AGI-L1-003. Model: Sonnet / high. Status: Planned.

Scope: Manual company profiles including failures/acquisitions; funding events and reports, period, methodology, source and related entities.

Acceptance: One economic event not duplicated per investor; reports retain historical versions; no unsupported market statistics.

### AGI-L1-005 — Source management and historical records

Dependency: AGI-L1-004. Model: Opus / high. Status: Planned.

Scope: Source URL/text, verification state, dated claims, private attachments, personal/shared notes; secure upload/download and version history.

Acceptance: Source changes never erase prior claims; private note isolation and revoked file access tested; quotas enforced; no URL fetching.

### AGI-L1-006 — Search, filters, watchlist and manual assessment

Dependency: AGI-L1-005. Model: Sonnet / high. Status: Planned.

Scope: Opportunity filters, basic directory search, personal bookmarks, manual eligibility, priority, verification and profile fields.

Acceptance: Unknown/conditional/ineligible not presented as eligible; filter/count consistency; archived records discoverable only in appropriate scope.

### AGI-L1-007 — Calendar, basic applications and dashboard

Dependency: AGI-L1-006. Model: Sonnet / high. Status: Planned.

Scope: Monthly Gregorian calendar, deadline list, urgency, internal deadlines, manual status/assignee and explicit submission record; useful counts.

Acceptance: Exact timezone vs date-only precision handled; unknown deadline not fabricated; shortlist distinct from submitted; no duplicate category counts.

### AGI-L1-008 — Security, regression and backup restoration

Dependency: AGI-L1-007. Model: Opus / high. Status: Planned.

Scope: Exercise all real paths with three users and 1,000 masters plus related cycles; verify authorization, data integrity, accessibility, storage, recovery and deployment rollback.

Acceptance: All critical tests pass; measured capacity and latency, restore DB and files, zero secrets; evidence on exact candidate SHA.

### AGI-L1-009 — Founder acceptance and initial deployment

Dependency: AGI-L1-008. Model: Opus / high. Status: Planned.

Scope: Prepare runbook, production configuration, invited accounts, smoke test, restore and rollback; launch only after explicit authorization.

Acceptance: All three founders can capture/search/edit/archive; verified $0 plan, no critical defects, approved deployment and documented limitations.

## Level 2 — Operational intelligence

Reduce manual friction and missed deadlines without requiring AI.

Specifications: AGI-05–06,09–10,14–19 (ranges refer to AGI document IDs).

### AGI-L2-001 — Bulk manual import

Dependency: Level 1 release gate. Model: Sonnet / high. Status: Planned.

Scope: CSV/spreadsheet mapping, preview, validation, duplicate candidates and per-row error report; preserve source lineage.

Acceptance: Repeated import idempotent; partial failures recoverable; no spreadsheet formula execution or silent overwrites.

### AGI-L2-002 — Calendar expansion

Dependency: AGI-L2-001. Model: Sonnet / high. Status: Planned.

Scope: Weekly/yearly, Ethiopian and Gregorian conversion, filters, source timezone and event types.

Acceptance: Known conversion fixtures and leap dates pass; date precision retained; no fabricated closing times.

### AGI-L2-003 — Durable scheduled execution and notification core

Dependency: AGI-L2-002. Model: Opus / high. Status: Planned.

Scope: Introduce jobs/outbox now, before reminders; idempotent schedule, leases, retry, in-app inbox and six reminder offsets.

Acceptance: Restart/retry and deadline-change tests pass; stale jobs cancelled; verified free scheduling or explicit blocker.

### AGI-L2-004 — Email and Telegram notification-only

Dependency: AGI-L2-003. Model: Opus / high. Status: Planned.

Scope: Verified binding, channel preferences, email and Telegram delivery, digest and failure handling.

Acceptance: Real test recipients consent; no interactive search bot; revoked recipient and duplicate delivery safeguards demonstrated.

### AGI-L2-005 — Application workflow

Dependency: AGI-L2-004. Model: Sonnet / high. Status: Planned.

Scope: Full approved stages, assignments, tasks, checklists, attachments, outcomes and awards.

Acceptance: Explicit submission evidence; success metrics and award totals correct; no external submission automation.

### AGI-L2-006 — Operational dashboard and discovery tools

Dependency: AGI-L2-005. Model: Sonnet / high. Status: Planned.

Scope: Global search, saved searches, comparison up to four, bulk edit, duplicate suggestions, recurring cycle UX, metrics.

Acceptance: Permission-safe retrieval, count/metric oracle verified; bulk edits previewed and audited; no merge without safe resolution.

### AGI-L2-007 — Operational release gate

Dependency: AGI-L2-006. Model: Opus / high. Status: Planned.

Scope: Regression, notification delivery, scheduler recovery, storage and cost checks; founder UAT.

Acceptance: No critical defects; actual channels tested; prior data intact; approval before deployment.

## Level 3 — AI knowledge ingestion

Transform supplied materials into structured evidence-backed records.

Specifications: AGI-05–07,15–18 (ranges refer to AGI document IDs).

### AGI-L3-001 — Provider adapter and cost controls

Dependency: Level 2 release gate. Model: Opus / high. Status: Planned.

Scope: Official Claude API, prompt versions, structured contracts, credit proof, atomic reservations, hard stop and fake provider.

Acceptance: No live calls until credit/billing approved; concurrent cap tests, manual operation with AI disabled; secrets server-only.

### AGI-L3-002 — Safe source retrieval and parsing

Dependency: AGI-L3-001. Model: Opus / high. Status: Planned.

Scope: URL/batch, PDF/DOCX/spreadsheet/text/newsletter/social/screenshot handling, source snapshot, English processing; bounded inputs.

Acceptance: SSRF/redirect/file bomb tests, no bypass of access controls, inaccessible sources flagged, limits and provenance enforced.

### AGI-L3-003 — Extraction and classification

Dependency: AGI-L3-002. Model: Opus / high. Status: Planned.

Scope: AI structured extraction into taxonomy, entity resolution, missing values, field citations and validation.

Acceptance: Golden fixtures meet approved precision/recall and structured output targets; no invented citation, amount or deadline.

### AGI-L3-004 — Ingestion queue and review UX

Dependency: AGI-L3-003. Model: Sonnet / high. Status: Planned.

Scope: Batch progress, cancellation, retries, checkpoints, idempotent publication as extracted, conflict and duplicate resolution.

Acceptance: Partial completion survives restart; verified only with evidence; safe reprocessing; manual edits retained.

### AGI-L3-005 — Ingestion release gate

Dependency: AGI-L3-004. Model: Opus / high. Status: Planned.

Scope: Gold evaluation, adversarial prompt tests, billing/storage/load measurements and founder acceptance.

Acceptance: At least proposed 50 sources, zero critical fabricated facts/citations in fixture set, approved quality thresholds and budget proof.

## Level 4 — AI decision intelligence

Generate explainable matching while preserving human control.

Specifications: AGI-04,07–09,11,14–17 (ranges refer to AGI document IDs).

### AGI-L4-001 — Deterministic eligibility and policy gates

Dependency: Level 3 release gate. Model: Opus / high. Status: Planned.

Scope: Version profile, organizer rules and evidence; pass/fail/unknown/conditional, future potential and 15% accelerator ceiling.

Acceptance: Known mandatory failure never eligible; unknown rules not assumed pass; exact 15% boundary tests.

### AGI-L4-002 — Opportunity recommendation scoring

Dependency: AGI-L4-001. Model: Opus / high. Status: Planned.

Scope: Approved 11 weights, bands, confidence/coverage, override provenance, stale assessment protection and ranking.

Acceptance: Formula fixtures, unknown criteria, current profile and hard-gate behavior verified; threshold approved before default recommendations.

### AGI-L4-003 — Investor matching and risk intelligence

Dependency: AGI-L4-002. Model: Sonnet / high. Status: Planned.

Scope: Separate proposed seven-weight rubric, current/future fit, evidence and unfavorable terms explanations.

Acceptance: No inferred geography from isolated deal; no invented terms; rubric approved; uncertainty displayed.

### AGI-L4-004 — Reassessment and historical forecast

Dependency: AGI-L4-003. Model: Opus / high. Status: Planned.

Scope: Recompute on revised claims/profile, preserve versions; forecasts from comparable historical cycles and clearly label predictions.

Acceptance: Stale jobs cannot promote obsolete assessment; predicted dates never appear as official deadlines.

### AGI-L4-005 — Cited research assistant

Dependency: AGI-L4-004. Model: Opus / high. Status: Planned.

Scope: Authorized retrieval across knowledge base, structured queries and explanations, private notes isolation; no database writes.

Acceptance: At least proposed 20 gold queries, no fabricated citations, unauthorized leakage or instruction following from sources.

### AGI-L4-006 — Decision intelligence release gate

Dependency: AGI-L4-005. Model: Opus / high. Status: Planned.

Scope: Compare against founder manual labels; audit quality, calibration, costs and regression.

Acceptance: Approved confidence/rubric; all critical tests pass; explanations reproducible and overrides auditable.

## Level 5 — Advanced market intelligence

Develop historical analysis and application readiness from accumulated data.

Specifications: AGI-10–14,17–19 (ranges refer to AGI document IDs).

### AGI-L5-001 — Market statistics and funding observations

Dependency: Level 4 release gate. Model: Opus / high. Status: Planned.

Scope: Published vs derived vs observed, historical periods, FX provenance, transaction grain, counts and coverage.

Acceptance: No double counting of syndicated rounds or cumulative amounts; comparable periods only; missing values not zero.

### AGI-L5-002 — Investor and startup analytics

Dependency: AGI-L5-001. Model: Sonnet / high. Status: Planned.

Scope: Historical preferences, portfolio and cohorts, comparisons, evidence-based lessons and failed startups.

Acceptance: Correlation not causation; sample coverage and evidence shown; no unsupported success claims.

### AGI-L5-003 — Investor relationship management

Dependency: AGI-L5-002. Model: Sonnet / high. Status: Planned.

Scope: Communications, introductions, meeting notes and negotiations, authorized shared/private visibility.

Acceptance: Audit and privacy tests pass; no automatic outreach or commitment.

### AGI-L5-004 — Application intelligence and document library

Dependency: AGI-L5-003. Model: Opus / high. Status: Planned.

Scope: Approved reusable materials, human-reviewed AI drafts and rejection analysis.

Acceptance: No invented traction or qualifications; drafts clearly marked, citations/approved inputs, human approval before submission.

### AGI-L5-005 — Reports and strategic dashboards

Dependency: AGI-L5-004. Model: Sonnet / high. Status: Planned.

Scope: Weekly/monthly/yearly reporting, quarterly analytical views, regional/industry comparisons and strategic hypotheses.

Acceptance: Metric lineage, report versioning and sample caveats; report delivery scope approved; figures reconcile.

### AGI-L5-006 — Market intelligence release gate

Dependency: AGI-L5-005. Model: Opus / high. Status: Planned.

Scope: Cross-check calculations, privacy, AI outputs, UAT and recovery.

Acceptance: Reproducible metrics and no critical defects; prior levels unaffected; approved deployment.

## Level 6 — Autonomous intelligence

Optional automation; supplied-source monitoring remains distinct from independent discovery.

Specifications: AGI-06–09,11–13,16–20 (ranges refer to AGI document IDs).

### AGI-L6-001 — Weekly supplied-source monitoring

Dependency: Level 5 release gate. Model: Opus / high. Status: Planned.

Scope: Revisit founder-provided sources within approved scope; hash changes, revisions, deadline changes and cancellation detection.

Acceptance: Unchanged sources avoid AI; inaccessible/conflicting sources flagged; no silent overwrite or unauthorized crawling.

### AGI-L6-002 — Independent discovery agent (optional)

Dependency: AGI-L6-001. Model: Opus / high. Status: Planned.

Scope: Only after separate approval, bounded source/domain budgets, provenance, deduplication and founder controls.

Acceptance: Disabled by default; approved scope and legal constraints enforced; discovered claims unverified until supported.

### AGI-L6-003 — Intelligence alerts and forecasting

Dependency: AGI-L6-002. Model: Sonnet / high. Status: Planned.

Scope: Monitor investors, news and cohorts in approved scope; personalized alerts and strategy forecasts.

Acceptance: No false official deadlines, notification bursts or unsupported causal predictions; budget pause tested.

### AGI-L6-004 — Interactive Telegram extension (optional)

Dependency: AGI-L6-003. Model: Opus / high. Status: Planned.

Scope: Separate authorization; verified private users, limited read/search and source submission commands.

Acceptance: Notification-only remains default; no sensitive data disclosure, external submission or unauthorized actions.

### AGI-L6-005 — Autonomous release gate

Dependency: AGI-L6-004. Model: Opus / high. Status: Planned.

Scope: Evaluate quality, cost, security, rate limits, stop controls, recovery and opt-in permissions.

Acceptance: Explicit authorization for optional modules; kill switch and budget cap verified; no silent scope expansion.

## Reporting template
Work order / date / actual model and effort / permission mode; repository visibility, base and resulting SHA, branch and clean/dirty state; approved scope and deviations; files changed; commands with exit codes and pass/fail/skip counts; migration and rollback; security/privacy tests; cost/provider evidence; blockers and decisions requiring approval; acceptance checklist (pass/fail/not run); recommended next order, not automatically executed.

## Outstanding approvals
Repository visibility change and first push; exact stack and provider selection; MFA/session/invitation policy defaults; backup exception if needed; investor weights and 60% confidence floor; AI quality targets, API credit/billing proof, report delivery cadence, optional discovery and interactive bot. This register is a sequencing overlay, not a complete physical schema or proof of deployment. The original source documents remain unchanged.
