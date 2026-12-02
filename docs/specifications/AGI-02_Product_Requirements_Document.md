# AGI-02 — Product Requirements Document

Version 1.0 | 30 November 2026 | Internal — Founder review

Testable product requirements for MVP Level 2 and explicitly deferred capabilities. Requirements IDs are stable traceability anchors.

Testable product requirements for MVP Level 2 and explicitly deferred capabilities. Requirements IDs are stable traceability anchors.

Version 1.0  •  30 November 2026  •  Internal founder review

## Objectives and success criteria

Enable three founders to discover, organize and evaluate global opportunities using their own supplied sources; reduce missed deadlines; preserve verifiable historical records; enable decisions on funding and strategic growth. All MVP requirements are mandatory unless explicitly marked conditional. User-facing exports, independent AI discovery, interactive Telegram and advanced applications are deferred.

| Goal | Proposed acceptance measure |
| --- | --- |
| Reliable library | At least 1,000 opportunities supported, with related cycles, evidence and assessments; no duplicate exact source or cycle under replay. |
| Decision support | Every published cycle has eligibility, fit status and verification state; unresolved values remain explicit. |
| Deadline awareness | Correct local and original-zone presentation; no duplicate logical reminders on retry; reschedule on revisions. |
| Access and trust | Unauthenticated and revoked users denied on every private route; all founder business roles equal; audit trail for changes. |
| Resilience | Manual CRUD, calendar and existing research remain usable without AI; backup restored in a clean environment. |

## Release policy

Acceptance measures are design targets, not measured results. Functional slices may ship internally during development, but MVP completion requires all P0 rows and the release gate on page 8. Conditional integration must be explicitly documented rather than silently skipped.

## Contents

2 Access and company  •  3 Ingestion  •  4 Library and matching  •  5 Calendar and applications  •  6 Market intelligence and assistant  •  7 UI and reporting  •  8 Non-functional and release plan

# 2. Access, administration and company

| ID / priority | Requirement | Acceptance criteria |
| --- | --- | --- |
| AUTH-01 / P0 | Invite-only accounts; cap three active or pending seats. | Public signup fails; expired/reused invite fails; fourth seat rejected atomically. |
| AUTH-02 / P0 | Email/password; Google if feasible; magic link optional; MFA recommended. | Email verification and reset work; OAuth cannot bypass invite; MFA decision documented. |
| AUTH-03 / P0 | Equal founder permissions; separate personal notes. | All founders can manage shared data; only author can read private notes; APIs enforce checks. |
| AUTH-04 / P0 | Revoke sessions; protected attachment access; no search indexing. | Revoked user denied on API/downloads; no sensitive data in public HTML or robots metadata. |
| ADM-01 / P0 | Audit changes and administrative actions; trash and restore. | Actor, action, time, target, diff captured; restore retains links; audit immutable via app. |
| ADM-02 / P0 | Manage settings, channels, budgets and backup operations. | All founders see usage and job health; no secret values returned in UI; export restricted to recovery. |
| PRO-01 / P0 | Version editable company and founder profiles. | New version triggers reassessment; prior evaluations remain reproducible. |
| PRO-02 / P0 | Profile completeness and preferences. | Unknown, private and not-applicable values distinct; explain missing facts without inference. |

## Primary user flow

Invitation → verify account → sign in → dashboard → review or add sources → inspect records and evidence → shortlist/assign → set internal deadline → track outcomes. Users can directly edit and archive records without AI availability.

# 3. Ingestion, sources and verification

| ID / priority | Requirement | Acceptance criteria |
| --- | --- | --- |
| ING-01 / P0 | Single/batch URLs, source directories, PDF, DOC/DOCX, spreadsheet/CSV, text, email/newsletter content, screenshot, social post. | Supported fixtures parse; unsupported/auth-blocked items return explicit status; manual paste/upload fallback. |
| ING-02 / P0 | Async job queue with per-item progress, retries and cost pause. | Partial failures retain completed items; rerun does not duplicate; budget-paused job can resume. |
| ING-03 / P0 | Extract typed structured facts; validate and auto-publish. | Invalid schema quarantines item; valid item publishes as extracted, not verified; no unsupported claims. |
| ING-04 / P0 | Store original source snapshots and field-level provenance. | Evidence links to exact snapshot and location; revisions remain accessible. |
| ING-05 / P0 | Deduplicate program master, cycle, source and entities. | Exact match links existing record; uncertain fuzzy matches queued for review; no silent destructive merge. |
| ING-06 / P0 | Conflicts and official-source precedence. | Different deadlines retained as claims; official evidence preferred when applicable; unresolved conflict flagged. |
| ING-07 / P0 | Manual edits to extracted fields with history. | Founder edit survives reprocessing; conflict shown; explicit reset to source possible. |
| ING-08 / P0 | Weekly source monitoring; changed content only reprocessed. | Unchanged hash skips AI; extension updates reminders; cancellation flagged; new cohort creates new cycle. |
| ING-09 / P0 | Founder-controlled discovery only; no autonomous broad search. | Fetch stays within submitted scopes; blocked sources not bypassed; all retrieval logged. |

Job states: queued, fetching, extracting, categorizing, deduplicating, evaluating, completed, partial, failed, budget_paused, cancelled. Source content is untrusted data, not instructions. Do not allow AI output to execute code or mutate records outside validated write paths.

# 4. Library, taxonomy and matching

| ID / priority | Requirement | Acceptance criteria |
| --- | --- | --- |
| OPP-01 / P0 | Program master + separate cycles and 20 multi-label categories. | Two annual cohorts remain separate; one opportunity appears in several filtered views without duplicates. |
| OPP-02 / P0 | Capture all approved record groups (AGI-03/05). | Null is not zero; currency, stage, geo, legal, dates, cost, benefit and terms filterable. |
| OPP-03 / P0 | CRUD, archive, trash, restore, sources and revision history. | Expired remains searchable; restoring preserves FK links; verified data not lost on edit. |
| OPP-04 / P0 | List/card/Kanban/calendar views, filter/sort, saved searches and bookmarks. | Same filters give same underlying IDs; bookmarks persist per founder. |
| OPP-05 / P0 | Side-by-side cycle comparisons. | Shows original currency, terms, fit, deadlines, evidence status; missing not misrepresented. |
| MAT-01 / P0 | Rules-based mandatory eligibility and future fit. | Known unmet mandatory gate returns ineligible; unknown gate cannot return eligible. |
| MAT-02 / P0 | Approved weights, thresholds, confidence and rationale. | Reproduce result from profile + rules + weights; missing values reduce confidence rather than scored fit. |
| MAT-03 / P0 | Risks, effort, competitiveness, improvement actions. | Estimate explicitly labeled; no invented acceptance rates; 15% equity constraint visible. |
| MAT-04 / P0 | Founder overrides and versioned custom weights. | Original retained; override reason required; weights sum 100%; reassess on profile changes. |

Recommendation view excludes currently ineligible or policy-incompatible opportunities by default; conditional/unknown results must display requirements and uncertainty. Library remains global. See AGI-04 for score calculation and status precedence.

# 5. Calendar, reminders and applications

| ID / priority | Requirement | Acceptance criteria |
| --- | --- | --- |
| CAL-01 / P0 | Week/month/year, Gregorian/Ethiopian, events and durations. | Known calendar conversion fixtures pass; original date precision preserved; all event types visible. |
| CAL-02 / P0 | Original zone and Africa/Addis_Ababa display. | UTC conversion correct on DST boundaries; unknown cutoff not invented; date-only marked. |
| CAL-03 / P0 | Deadline colors, rolling, unknown, predicted, filters. | Expired/critical etc. based on actual cutoff; forecast never presented as official. |
| NOT-01 / P0 | Website, email, Telegram notification-only; 60/30/14/7/3/1 days. | Per channel recipient preferences, delivery logs, retry and dedup; bot does not expose search or commands. |
| NOT-02 / P0 | Changes, new records, fit changes, weekly summary. | Extension cancels obsolete future reminders; no stale deadlines; channel payload minimal. |
| APP-01 / P0 | Cycle-specific shortlist, assignment and application stage. | Shared application has one canonical status per cycle; authorized founder can update; log history. |
| APP-02 / P0 | Tasks, notes, comments, attachments and internal deadlines. | Task completion and owner persisted; personal notes isolated; attachment requires auth. |
| APP-03 / P0 | Human-controlled submission and outcome. | No external submission integration; submitted status requires explicit founder action; record result and evidence. |
| APP-04 / Future | Reusable docs/answers, AI drafting, rejection analysis, approval workflow. | Never submit automatically; future acceptance criteria defined before implementation. |

Pipeline: discovered → under review → shortlisted → approved internally → preparing → ready → submitted → under evaluation → interview/pitch → accepted/rejected/withdrawn → completed/archived. Skip inapplicable stages with logged reason; preserve history.

# 6. Market intelligence and AI assistant

| ID / priority | Requirement | Acceptance criteria |
| --- | --- | --- |
| INV-01 / P0 | Investor directories, type, thesis, geographies, stages, checks, portfolios, public contacts, relevance. | No-open-call investors supported; individual and firm linked; current/future fit independently labeled. |
| INV-02 / P0 | Separate investor score, credibility, contact/pitch path. | Distinct rubric version; no inference from personal nonpublic data; sources visible. |
| INV-03 / Future | Investor relationship management. | Communications/meetings/negotiations not part of MVP. |
| STU-01 / P0 | All-sector startup intelligence, related sectors prioritized. | Include failed/inactive/acquired/closed and successful; source-backed operating state. |
| STU-02 / P0 | Funding links, grants, programs, investors and milestones. | Single transaction not multiplied by investors; alumni links resolve canonical program/cycle. |
| STU-03 / P0 | AI similarities, patterns and lessons for Adulis. | Distinguish evidence, interpretation and causation; report dataset limitations. |
| STU-04 / Future | Advanced startup comparisons. | Basic profiles in MVP; advanced comparison later. |
| TRN-01 / P0 | Funding trends across regions, sectors, stages and types; month/quarter/year. | Published data and observed AGI data separate; denominator, scope, source, period and currency shown. |
| TRN-02 / P0 | Historical reports, preference changes, cross-segment comparisons and AI recommendations. | No claims beyond available data; preserve report revisions and scope. |
| AI-01 / P0 | Cited knowledge-base assistant. | Retrieval uses authorized records; answer cites evidence or abstains; no autonomous discovery. |

# 7. Interface and reporting requirements

| Workspace | MVP destinations / behavior |
| --- | --- |
| Overview | Executive dashboard, recommended opportunities, deadline summary, recent activity. |
| Opportunity Intelligence | Library; accelerator, grant, competition and remaining category views; watchlist; compare; historical archive. |
| Market Intelligence | Investors, organizations, startup intelligence, funding trends and historical reports. |
| Applications | Pipeline, assigned tasks, notes, attachments, calendar. |
| Knowledge | Sources, ingestion queue, evidence viewer, AI research assistant. Future: reusable document library. |
| Administration | Company profile, invitations/users, preferences, audit, recovery, budget and settings. |

## UX-01–04 / P0

Global search covers opportunities, organizations, investors, startups, source documents, and authorized notes; query filters and saved searches persist. All data views support loading, empty, error, stale and access-denied states. Responsive enterprise dashboard with English labels, light/dark mode, keyboard access, semantic headings and non-color-only status indicators. No general export control in MVP.

## MET-01 / P0 — dashboard metric definitions

Count distinct cycles for total/open/eligible/recommended/future fit/verification, and distinct master IDs for organizations/investors. Recommended = eligible, policy-compatible and score ≥65 with sufficient confidence (proposed threshold in AGI-04); conditional/unknown shown separately. Upcoming = open with deadline within selected window; missed = explicitly tracked deadline passed without submission, not all expired records. Applications in progress = preparing/ready; submitted counts submission events or unique submitted applications (label denominator). Success rate = accepted ÷ (accepted + rejected), exclude pending/withdrawn; show N/A when denominator zero. Funding secured = documented awards, not listed opportunities. Potential funding and savings = disclosed comparable maxima or ranges for selected cycles, grouped by funding type/currency; avoid duplicated packages, conditional awards and unknown amounts; never represent as expected funding. Discovery over time and recently updated use ingestion and revision timestamps respectively.

# 8. Non-functional requirements and release plan

| ID | Proposed release acceptance |
| --- | --- |
| NFR-01 | Private routes/API/storage; session revocation, CSRF/XSS/injection protections, SSRF prevention, rate limits, least privilege, secrets server-side, no private caching. |
| NFR-02 | 1,000 cycles/opportunities plus related records; paginate all lists; target p95 list/search ≤2 s in representative test, excluding cold starts/network and external AI; measure and document. |
| NFR-03 | Daily backup if supported, independent weekly backup and restore drill; proposed RPO 24 h with daily backup, otherwise documented weekly limit; RTO target 4 h, unverified. |
| NFR-04 | Budget hard pause before additional spend; quotas for jobs, input, storage and output; manual operation remains available. |
| NFR-05 | Availability target 24/7; observe job failures, queue age, source freshness, notifications and API spend; no SLA claim. |
| NFR-06 | Keyboard navigation, status text, contrast and responsive tests at mobile/tablet/desktop; target WCAG 2.2 AA for core flows. |
| NFR-07 | Provider adapters, migrations, seed fixtures, test suite, deployment/restore documentation; no production secrets in repository. |

## Build sequence and release gate

Foundation → taxonomy/profile/manual entry → ingestion/evidence → matching → calendar/notifications → dashboard/search → application tracker → market intelligence/assistant → monitoring/security/backup/deployment. Acceptance: trace P0 IDs to tests; resolve critical security and data-integrity defects; demonstrate source-to-record-to-deadline end-to-end; run dedup/retry/AI-outage, 1,000-record, authorization and restore tests; verify provider free-tier feasibility. Future features require separately approved scope.

Dependencies: provider selection, Claude credit balance, email deliverability, Telegram recipient enrollment, supported source access, verified calendar library and real profile data. No performance, security or cost outcome is asserted by this PRD.
