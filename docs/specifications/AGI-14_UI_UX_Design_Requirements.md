# AGI-14 — UI/UX Design Requirements

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Product experience and scope

Design a private, responsive enterprise intelligence dashboard that enables three equal-permission founders to find opportunities, understand eligibility, act before deadlines, inspect supporting evidence and learn from funding history. English-only interface and supported English inputs; Ethiopian and Gregorian calendars; light and dark themes. All AGI-02 UX-01–04 and MET-01 requirements apply; detailed rules in AGI-06–13 remain authoritative. No public marketing or self-registration experience, general data export, interactive Telegram or advanced CRM in MVP.

| Principle | Design requirement |
| --- | --- |
| Decision-first | Prioritize actionable deadlines and eligible opportunities rather than decorative charts. |
| Evidence-first | Show source, last checked, verification and uncertainty at point of use; never bury disqualifying requirements. |
| One canonical record | Category views, dashboard, calendar and pipeline link the same cycle; no duplicate editing surfaces with inconsistent values. |
| Dense but legible | Professional tables, compact cards, progressive disclosure, persistent filters; whitespace and readable typography. |
| Responsive equivalence | Mobile users can complete every MVP workflow; different layouts, same permissions and information. |
| AI-independent | Manual CRUD, calendar, research and deterministic metrics remain useful while AI is paused or unavailable. |

## Experience architecture

Desktop: collapsible left navigation, persistent top bar with global search, notifications and user menu, main content with breadcrumbs and filter/action toolbar. Detail pages use tabs and optional evidence drawer. Mobile: top bar, compact navigation drawer, full-width screens, filter bottom sheet, sticky contextual actions where safe; no permanent side panel that obscures content. All routes require authenticated session except invitation, login and account recovery. Route labels below are proposed; preserve stable IDs and deep links.

## Contents

2 Sitemap and navigation; 3 Visual system and responsive behavior; 4 Dashboard and library; 5 Detail, matching and calendar; 6 Applications and market intelligence; 7 Knowledge and administration; 8 Interaction and accessibility; 9 QA and handoff.

# 2. Sitemap, navigation and route contract

| Workspace / destination | Proposed route and release |
| --- | --- |
| Overview: executive dashboard | /dashboard; MVP landing |
| Recommended, watchlist | /recommendations, /watchlist; MVP |
| Opportunity library | /opportunities; table/card/Kanban/calendar views; MVP |
| Accelerators, grants, competitions, remaining categories | /opportunities?category=CAT-xx; saved category views; MVP |
| Compare, historical archive | /opportunities/compare, /archive; MVP |
| Opportunity detail | /cycles/:id; canonical cycle; master and prior cycles linked |
| Market: investors, organizations | /investors, /organizations, /investors/:id, /organizations/:id; MVP |
| Startup intelligence | /startups, /startups/:id; MVP; advanced multi-startup compare later |
| Funding trends and reports | /market/trends, /funding-reports, /funding-reports/:id; MVP |
| Applications and calendar | /applications, /applications/:id, /calendar; MVP |
| Knowledge: sources, ingestion | /sources, /sources/:id, /ingestions, /ingestions/:id; MVP |
| AI research assistant | /assistant, /assistant/:threadId; MVP |
| Notifications | /notifications; MVP |
| Administration | /settings/profile, /settings/accounts, /settings/preferences, /settings/rubrics, /settings/usage, /settings/audit, /settings/recovery, /settings/trash; MVP |
| Future documents, CRM, advanced analytics | /documents, /relationships, /analytics; deferred, not active in MVP |
| Public entry | /sign-in, /invite, /verify, /reset-password; no public signup |

Navigation uses stable workspace groups, active item indication, accessible breadcrumbs and recent destinations. Category pages are parameterized views with human-readable headings and category definitions, not 20 independent tables. Route query stores shareable nonsensitive filter/sort/calendar state; do not put secrets, private note text or invitation token in analytics URLs. Back navigation restores filters, page/scroll where practical. Invalid/deleted entity route returns safe not-found or authorized archive/restore path. Global search results grouped by entity type (cycle, master, organization, investor, startup, source, authorized note), with highlighted match and source state. Search suggestions never leak private notes; keyboard shortcut optional and discoverable.

# 3. Design system and responsive specification

Proposed visual direction: refined navy/slate enterprise interface, restrained teal primary accent, neutral backgrounds, semantic amber/red/green with icon and text. Use system sans-serif or locally bundled licensed font; tabular numerals for metrics; no external font tracking. All tokens semantic and theme-specific. Exact palette and logo are not founder-approved branding; validate contrast before implementation.

| Token / element | Proposed light / dark or dimensions |
| --- | --- |
| Canvas / surface | #F5F7FA / #111827; #FFFFFF / #1F2937 |
| Primary text / secondary | #142238 / #F3F4F6; #526174 / #B8C3D4 |
| Border / focus | #D8E0E9 / #39485D; #155EEF / #8DB7FF |
| Primary action | #0F766E with white text / #5EEAD4 with dark text |
| Status colors | Urgent red, warning amber, positive green, rolling blue, forecast purple, neutral gray; pair with labels/icons; contrast-tested theme variants. |
| Typography | 28–32 px page title; 20–24 section; 14–16 body/table; 12–13 metadata; 1.4–1.6 line height. |
| Spacing / shape | 4 px base scale: 4/8/12/16/24/32/48; 6–10 px radius; restrained shadows. |
| Controls | 44 px preferred touch hit area; 36–40 px dense desktop controls; accessible name and visible focus. |
| Grid | Desktop 12-column; tablet 8; mobile 4; content width adapts to data. |

Breakpoints (proposed): 320–639 mobile single column; 640–1023 tablet adaptive two columns/drawer; ≥1024 desktop sidebar and multi-column; ≥1440 wide table and optional detail side panel. Test 320, 390, 768, 1024, 1440 CSS px and 200% zoom. Avoid page horizontal overflow; wide data tables may scroll within labeled region or switch to stacked rows. Preserve mandatory fields via disclosure, not hidden information. Use keyboard-operable sorting, filter chips with remove controls, persistent saved views and plain language labels. Provide theme setting per account, system default and no flash of unreadable content. All severity palettes must meet WCAG 2.2 AA contrast tests; colors are starting tokens, not conformance claims.

# 4. Executive dashboard and opportunity library

## Dashboard layout (proposed content hierarchy)

Top: page title, as-of date, add source/manual opportunity buttons, data freshness and filter scope. First row: distinct open/eligible/recommended cycles, upcoming deadlines, urgent alerts. Second row: actionable upcoming deadline table and recommended opportunities with eligibility, score/confidence, date and source. Third row: potential equity-free/equity funding and operational savings (labeled disclosed potential, not guaranteed), application status and documented funding secured. Lower: discovery trends, success rate, missed deadlines, future eligibility, verification queue, organizations/investors tracked and recent activity. On mobile stack urgency, recommendations and tasks first. Metric tiles navigate to filtered underlying records; show denominator and scope. Use AGI-02 MET-01 definitions; no implied market-wide coverage. Unknown or unavailable is N/A.

| Library element | Required content / interaction |
| --- | --- |
| Toolbar | Search, category/region/eligibility/availability/stage/terms/attendance/verification/confidence/deadline filters; advanced drawer, clear all, saved search, view switch, sort, add. |
| Table | Name/program/cycle, category, organizer, geo, funding + original currency, equity/terms, deadline and precision, eligibility, relevance/confidence, verification, watchlist/action. Sort stable and paginated. |
| Card | Same decision-critical facts; source/updated info; bookmark and detail; avoid oversized decorative imagery. |
| Kanban | Read-only grouping by selected supported dimension (e.g., eligibility or availability); no drag to change derived status. Application pipeline owns editable stage transitions. |
| Calendar view | Same filtered cycle IDs, event overlays, link to full calendar; no invented dates. |
| Compare | Founder selects up to 4 cycles (proposed); aligned terms, cash/in-kind, equity, eligibility, effort, deadline, confidence, sources and risks; unknown cells explicit. |

Default recommendations use engine gating, not UI guesswork. All global/ineligible/expired items remain in library or archive. Multi-category filters return distinct cycle IDs. Display selected result count, filter chip count, pagination loading, no-results with clear filters; never silently reset user selections. Watchlist personal bookmarks and shared shortlists are explicitly different controls.

# 5. Opportunity details, matching and calendar

Detail header: canonical name, organizer link, cohort/cycle, availability, verification, eligibility, policy compatibility, fit and confidence. Explicit banner for ineligible, conditional, stale, predicted and conflicting claims. Primary actions bookmark/shortlist/assign/start application as appropriate, open verified official application link (external indicator), edit/reevaluate. Never imply automatic submission. Sections: overview, benefits/terms, eligibility and Adulis match, dates/attendance, application requirements, risks, evidence/history, related cycles, notes. Full data dictionary fields remain accessible through tabs or disclosure.

Fit panel shows criterion weights and contributions, source quality, missing facts, mandatory requirements and future milestones. Score unavailable displays N/A; high score with low confidence shows warning; current ineligibility cannot be visually overridden by a green rating. Founder overrides require reason, display author/date and original assessment, mark stale after changes. Evidence drawer shows raw text or source preview, claim locator, immutable snapshot, source date, verification, conflicts and selection options. Editing uses revision check and unsaved-change confirmation.

## Calendar and reminder UI

| Element | Requirement |
| --- | --- |
| Views | Week/month/year; Gregorian/Ethiopian toggle; today, date navigation, range header, filter chips; preserve selected date when switching. |
| Events | Application open/deadline, interview, pitch, result, duration, internal preparation; distinguish official vs internal and predicted. |
| Deadline status | Expired gray; ≤24h critical red; >24h–7d red; >7–14d orange; >14–30d yellow; >30d green; rolling blue; unknown neutral; forecast purple. Use AGI-09 exact calculation. |
| Details | Original source date/time/zone, Addis time where known, event precision, recurrence estimate and evidence; date-only not given fabricated closing hour. |
| Reminders | Channel preferences, 60/30/14/7/3/1 days, next scheduled reminder, delivery failure and retry status; per-user verified destinations. |

Calendar filters for category, fit, eligibility, event kind and date status; unknown/rolling dates appear in separate undated panel. Year view uses accessible event counts and opens month/day details. Mobile week uses compact list or horizontally navigable day columns with alternative accessible list. Notifications inbox has read/unread, category, event links and channel status; distinguish delivered vs queued/failed; no claim of external receipt when unknown.

# 6. Application and market intelligence workspaces

| Destination | Design requirements |
| --- | --- |
| Application pipeline | Stage lanes and equivalent list, owner/priority/category filter; card shows cycle, deadline, owner, tasks and warning; keyboard stage action with transition validation and reason. |
| Application detail | Stage history, assignment, checklist, comments, shared/personal notes, attachments, official vs internal date, submission evidence, result and award; ready status never submits. |
| Investor directory/detail | Searchable grid/table, type/mandate/check size/stage/geo/current-future fit/confidence; no-open-call badge; tabs mandate, portfolio, pitch contacts, evidence, assessment. |
| Organization profile | Description, official source, associated programs/cycles, investor links, startup links where documented; no duplicate record. |
| Startup directory/detail | Industry, dated status, geography, funding and evidence; profile, timeline, participants, programs, growth/challenges and Lessons for Adulis; no inferred valuation. |
| Funding Trends | Origin selector, filter scope and period, chart/table, exact values, units, source, n and coverage; warnings for incomparable metrics; no fabricated trend. |
| Reports archive/detail | Historical and revised reports, publisher, date, scope, methodology, extracted observations, evidence, AI summary and version. |

Pipeline drag-and-drop optional on desktop, always provide accessible move action; invalid transition or concurrent edit rolls back optimistic state and explains why. Status changes are logged, archive/restore preserves history. Comments identify author/time. Attachment preview/download checks authorization. Personal notes have persistent private indicator; shared notes explicit. AI-generated learning and market interpretations distinguish verified source facts, computed results, hypotheses and suggested actions. On mobile chart and source cards stack, tooltips available via focus/tap, and data table alternative remains accessible. Advanced startup comparison, CRM, AI drafting and reusable documents remain deferred. No external outreach button.

# 7. Knowledge, assistant and administration

| Page | Design requirements |
| --- | --- |
| Add knowledge | Choose URL/batch/directory, upload PDF/DOC/DOCX/XLS/CSV/screenshot, text/newsletter/social content; show English support, scope, limits and privacy; review submitted items, submit to queue. |
| Sources | Search/filter by kind, monitoring, verification, stale/conflict; original snapshot viewer, last/next check, recheck, disable monitoring, edit scope and archive. |
| Ingestion queue | Parent/item progress, success/partial/failure/budget paused, retry/resume/cancel as allowed; show extracted linked IDs, remediation and cost estimate; no indefinite spinner. |
| Evidence review | Side-by-side claims and source snapshots, selected value, manual override, merge candidate accept/reject, history and source locator; no silent overwrite. |
| AI assistant | Private thread by default, explicit sharing with access recheck; question input, response/citation cards, evidence jump, limitations, retry, budget state, no autonomous discovery. |
| Company profile | Editable sections for confirmed facts, unknown/withheld/N/A, stage, registration, founder facts and policy; preview changes and reassessment impact; version history. |
| Accounts / security | Three active/pending seats, invite and revoke, verified identity, equal role, password/reset, conditional Google/MFA; sensitive actions confirm; no public signup. |
| Preferences / rubric | Theme, calendar, timezone, channel binding, reminders, scoring weight sum 100, version/change impact; validation. |
| Usage / recovery / audit / trash | Budget remaining/reservations, job health, provider status; backup timestamps and restore instructions; searchable audit, recoverable archive/trash; no secret values. |

Auth: sign-in, invitation redemption, email verification, reset and revoked/expired states; generic authentication failures avoid account enumeration. Invite redemption must not reveal user data before proof. Telegram setup permits verification binding only, not interactive search; notification channels use verified targets. If AI credits run out, preserve prompt draft and show manual alternatives, not a checkout prompt. All admin views accessible to equal founder accounts but private notes and secrets remain restricted. Backup export is protected operational recovery, not general reporting.

# 8. Interaction, accessibility and quality states

| State | Required design behavior |
| --- | --- |
| Loading / saving | Skeleton for initial view; progress for async work; disable duplicate mutation; keep previous data on refresh with indicator. |
| Empty | Explain whether no records, no match, not connected, unknown or not yet analyzed; relevant next action. |
| Error / degraded | Inline validation with field focus; retryable errors and correlation ID; manual path when AI or channel fails; never show stack trace. |
| Stale / conflicting | Explicit timestamp and warning, compare evidence, refresh/reassess; stale not same as false. |
| Unauthorized / revoked | Safe redirect or denied/not found; clear sensitive client data on logout; no leaked titles in errors. |
| Concurrent change | Expected revision conflict; show latest and unsaved diff; user resolves; no blind overwrite. |
| Destructive action | Name target and consequence; confirmation, restore path and audit; permanent deletion more restrictive. |

Accessibility target WCAG 2.2 AA: semantic headings/landmarks, skip link, keyboard focus order, visible focus not obscured, accessible labels/errors/status live regions, dialogs trap and restore focus, non-color status cues, chart data alternative, text scaling/reflow, reduced motion, contrast and target size checks. Avoid drag-only interactions; authenticate without cognitive puzzles where possible. Reference: W3C WCAG 2.2, https://www.w3.org/TR/WCAG22/ (checked 30 Nov 2026). Conformance requires manual and automated testing; this document alone does not certify it.

Performance: target p95 list/search ≤2s under AGI-02 conditions; bounded pagination, avoid loading all 1,000+ records or huge PDFs in browser, defer heavy charts, preserve no-JS error fallback where relevant. Store nonsensitive UI preferences per account; never persist auth secrets or private responses in local storage/service-worker cache. Use plain language: “Currently ineligible,” “Not yet verified,” “Deadline time unknown,” “AI budget paused.” No ambiguity between potential and secured funding, forecast and official date, private and shared content.

# 9. Acceptance, design handoff and review gates

| Test / trace | Required demonstration |
| --- | --- |
| UXD-01 / UX-01–04 | All sitemap MVP routes navigable at desktop/mobile; category views share canonical records. |
| UXD-02 / OPP-04,05 | Filters/sort/view switching preserve same selected IDs, saved searches and compare; multi-label dedup. |
| UXD-03 / MAT-01–04 | Hard failure, low confidence, unknown and override all legible in both themes, not color-only. |
| UXD-04 / CAL-01–03,NOT-01 | Calendar conversions, date-only, forecast, urgency, channel failures and notification actions visible. |
| UXD-05 / APP-01–03 | Keyboard-only pipeline update, stale edit recovery, private note isolation, human-controlled submission. |
| UXD-06 / INV,STU,TRN | No-open-call, acquired/closed, unknown valuation, separate metric origins and evidence drilldown. |
| UXD-07 / ING,AI-01 | Batch partial failure, retry, source conflict, budget pause and cited assistant shown with manual fallback. |
| UXD-08 / AUTH,NFR-06 | Invite/revoke; no private cache; 320–1440 px, zoom, keyboard, screen reader and contrast tests. |

Design handoff before implementation: produce wireframes for each core route and error/empty/permission state; component inventory and semantic tokens; responsive layout variants; interaction prototypes for ingestion, opportunity assessment, calendar and application workflow; mapping of component props to API fields; accessibility annotations; fixture data; acceptance screenshots in both themes. Use only synthetic or approved internal data. Validate with founders on laptop and phone. No actual UI mockups or implemented prototype are included here; the deliverable is a buildable requirements specification. Proposed palette, breakpoints, route names, layout, comparison cap and component sizes are reviewable engineering/design defaults. AGI-16 and AGI-17 must finalize security and QA; AGI-15 defines runtime and API conventions.
