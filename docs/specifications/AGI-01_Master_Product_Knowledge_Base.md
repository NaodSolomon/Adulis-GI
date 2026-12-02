# AGI-01 — Master Product Knowledge Base

Version 1.0 | 30 November 2026 | Internal — Founder review

Canonical product decisions, operating boundaries and decision governance for the private funding intelligence system.

Canonical product decisions, operating boundaries and decision governance for the private funding intelligence system.

Version 1.0  •  30 November 2026  •  Internal founder review

## Purpose and authority

This baseline consolidates the founder answers from 28 and 30 November 2026 (questions 1–16). AGI-01 records approved intent; AGI-02 translates it into testable requirements; AGI-03 defines classifications; AGI-04 defines the company profile and matching policy; AGI-05 specifies the logical data model. Detailed AI, security, infrastructure and UI specifications will follow as AGI-06–20.

| Status | Interpretation |
| --- | --- |
| Approved | Direct founder answer or explicitly accepted recommendation. |
| Design baseline | Implementation detail proposed in this package; reviewable and not a separate founder decision. |
| Deferred | Approved future direction, not an MVP release requirement. |
| Unresolved | Requires evidence or a subsequent decision; do not invent defaults as facts. |

## Product thesis

AGI turns founder-provided funding knowledge into a searchable, source-backed institutional memory. It must reveal what is available, what Adulis can pursue now, what may become accessible later, and how to prepare. It is not a public marketplace, fundraising intermediary or automated application submission system.

## Contents

2  Approved scope and actors  •  3  Knowledge and intelligence  •  4  Workflow and calendar  •  5  Governance, constraints and roadmap  •  6  Decision ledger and release gates

# 2. Approved scope and actors

| Decision / reference | Canonical baseline |
| --- | --- |
| 1.1–1.4 | Adulis Growth Intelligence (AGI); internal only; Level 2 now; basic investor, startup and trend intelligence included, deeper capabilities later. |
| 2.1–2.4 | All 20 opportunity categories; multi-category records; all funding campaign types; non-cash benefits included. |
| 3.1–3.5 | All regions and countries, including inaccessible opportunities; remote/hybrid/on-site; relocation shown as a consideration; travel/visa/accommodation support tracked. |
| 11.1–11.3 | Three named invitation-only accounts, equal permissions. Possession of URL is not sufficient. No public signup. |
| 12.1–12.8 | Independent repo, DB and deployment; $0 additional monthly target; Codex for implementation; Claude API for AI; responsive enterprise dashboard; start with 1,000 opportunity records. |
| 16.1–16.2, 16.7 | Cloud-hosted, intended 24/7; free subdomain acceptable; English interface and English-only supported inputs initially. |

## Actors and operating model

Founders share the same business permissions: create, edit, assess, assign, archive, restore, configure and invite within the three-account limit. Personal notes are author-private; shared notes are visible to all founders. No separate administrator privilege tier is required. Machine actors (ingestion worker, notification scheduler, backup worker) use restricted service identities, never a founder session.

## Product non-goals

No external customers, paid SaaS plans, public opportunity catalog, automatic investor outreach, automated submissions, autonomous internet discovery in MVP, or interactive Telegram commands. No user-facing PDF/Excel/CSV/JSON report export yet; protected backup/recovery exports remain required.

# 3. Knowledge and intelligence

| Domain | Approved policy |
| --- | --- |
| Source inputs (6.1–6.2) | Single/batch links, directories, PDF, DOC/DOCX, spreadsheets/CSV, text/articles, email/newsletter content, screenshots and social posts. Directory discovery limited to supplied source boundaries and permitted access. |
| Processing (6.3–6.10) | Founder supplies knowledge; auto-extraction, classification, deduplication, immediate publication, citations, conflicts, official-source priority and weekly monitoring. AI-assisted discovery optional later. |
| Evidence (5.1–5.5) | Store original materials separately, structured data, source revisions, recurring program masters and cycles, original currency + USD + ETB, expired records retained. |
| Matching (7.1–7.10) | Approved weighted score, independent eligibility, confidence, explanation, effort, risks, manual overrides, eligibility improvement actions and customizable weights. |
| Investor intelligence (13) | Track open-call and no-open-call investors; complete profiles, public professional contacts, current/future fit, distinct scores and eventual relationship management. |
| Startup intelligence (14) | All startup sectors, prioritize Adulis-relevant ones; include failed, inactive, acquired and shut-down; links to investors/programs; similarity, patterns, lessons and eventual comparisons. |
| Funding trends (15) | Global to Ethiopian and sector/stage/region analysis; monthly, quarterly, annual; AI summaries; historical reports; separate published statistics from database-derived indicators. |

## Core information lifecycle

Founder input → queued ingestion → retrieval and immutable snapshot → validated extraction → duplicate resolution → published record with field evidence → eligibility / score / confidence → search, calendar, dashboard and notifications → weekly recheck → revision or new cycle. Failed or blocked sources remain visible with remediation steps. Manual edits preserve history and do not erase source evidence.

# 4. Workflow, calendar and interfaces

| Area | Approved baseline |
| --- | --- |
| Calendar (8) | Weekly, monthly, yearly; Gregorian + Ethiopian; openings, deadlines, interview/pitch, announcements, durations and internal milestones; original zone + Addis Ababa time; historical forecasts marked. Filters by category, fit and eligibility. |
| Notifications (8.4–8.5, 16.6) | Website, email, Telegram notification-only bot; 60/30/14/7/3/1 day reminders; changes, alerts and summaries. No interactive bot in MVP. |
| Applications (9) | Bookmark, shortlist, assign, track status, tasks, notes, comments and attachments. Future reusable docs, AI writing, rejection analysis and approval flows. Human approval before any external submission. |
| Navigation (10) | Overview, opportunity intelligence, market intelligence, applications, knowledge management and administration; all previously listed pages, phased as approved. Card/table/Kanban/calendar, filters, saved searches, global search, comparison and light/dark. |
| Metrics (10.4) | Opportunity coverage, eligibility, recommended, deadlines, potential funding and savings, application status/success, funds secured, verification, future fit, organizations/investors and recent updates. |
| Account experience (11,16) | Email/password; Google if feasible; magic link optional; MFA recommended; invite-only. English-only. Responsive desktop and mobile. |

## Lifecycle distinctions

Opportunity publication, availability, verification, eligibility, relevance and application progress are independent state machines. An expired cycle remains published in archive; an ineligible open cycle remains discoverable with warning; a shortlisted cycle may still have unverified evidence. No state should silently imply another.

# 5. Governance and operating constraints

| Area | Rule / constraint |
| --- | --- |
| Data retention (11,16) | Retain cycles, original sources, revisions, reports and application history indefinitely subject to lawful retention/storage limits. Recoverable trash; permanent deletion controlled and audited. |
| Security | Authentication on UI, API, attachments and backups; private storage; encrypted transport; secrets server-side; least privilege for jobs; tamper-resistant audit trail. AI receives only task-relevant information. |
| Monitoring | Weekly checks of submitted sources; use change hashes; skip unchanged content; new cycle rather than overwrite prior year; flag conflicts/unreachable URLs. |
| Backups | Daily automated when supported, weekly independent encrypted backup and manual protected export; verify restoration. |
| AI budget | Existing Claude subscription is not an API credential. Claim eligible API credits in Claude Console, use server-side API key, enforce hard application budget and provider spend controls; pause before incremental spend. |
| Availability | 24/7 is target, not a verified SLA. Validate cloud quota, job scheduling, egress, email, storage, backups and cold starts before provider selection. |
| Provider independence | Relational model and interfaces for AI, retrieval, object storage, auth, mail, bot and scheduling. No vendor selected in this package. |

## External dependency note

Anthropic documents monthly API credits for eligible plans separately from subscription usage. Actual credit balance, expiry and billing configuration are unverified. Reference (checked 30 Nov 2026): https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers and https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan.

# 6. Release boundary and decision ledger

| Release | Scope |
| --- | --- |
| Foundation | Private accounts, security, schema, taxonomy, profile, manual entry and source management. |
| MVP — Level 2 | All required inputs, constrained extraction, evidence, deduplication, matching, library, search, dashboard, comparisons, basic application pipeline, calendar, notification channels, weekly monitoring, backups, investor/startup/organization directories, basic trend intelligence and cited AI assistant. |
| Subsequent phases | Reusable application library, AI application writing/rejection analysis, advanced approval, investor CRM, deeper startup comparisons/analytics and forecasting, optional independent research and interactive bot only if later approved. |

## Decision reconciliation and change control

The 30 Nov approval of Sections 13–16 and previously unanswered recommendations closes the discovery questionnaire. Later answers override earlier proposals: English-only supersedes multilingual extraction; Telegram notifications only supersedes interactive bot in initial scope; export deferral supersedes early general export proposal. Opportunity taxonomy is corrected to 20 distinct categories. Quarterly trend analysis remains approved.

Design choices introduced here: normalized relational schema, separate lifecycle axes, evidence/confidence model, conservative missing-data policy, explicit release gates and service identities. They are implementation baselines, not verified deployment decisions. Record changes with decision ID, date, rationale, owner, affected AGI documents and superseded rule.

## Unresolved and release gates

Populate incorporation jurisdiction, revenue/traction, founder facts and preferences in AGI-04; choose providers and test zero-cost feasibility in AGI-18; confirm MFA method, exact quota and backup/retention limits; approve operational SLOs; validate permissions, ingestion, evidence, matching, calendar and recovery before launch. Do not claim a live deployment or tested schema from these documents.
