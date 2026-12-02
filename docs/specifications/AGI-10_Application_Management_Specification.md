# AGI-10 — Application Management Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## Purpose and release boundaries

Give three Adulis founders one shared record of each funding application, from discovery to outcome, without automating external submissions. This implements AGI-02 APP-01–04, OPP-04, MET-01, AUTH-03 and ADM-01; aligns with AGI-03 application stages, AGI-05 §9 and AGI-09 internal calendar/reminders. Application progress is independent of opportunity availability, eligibility and verification.

| Capability | Release |
| --- | --- |
| Personal bookmarks, shared shortlist, ownership and priority | MVP |
| Cycle-specific status pipeline and stage history | MVP |
| Notes, comments, tasks, basic checklists and attachments | MVP |
| Internal preparation deadlines and notifications | MVP |
| Explicit manual submission and outcome logging | MVP |
| Reusable document library and application answers | Future |
| AI application drafting and rejection analysis | Future |
| Advanced approval workflow | Future |
| Automated external submission or outreach | Not authorized; no external integration in MVP |

## Core operating rules

One canonical shared application per cycle (AGI-05); a personal bookmark is not an application and does not imply shared intent. Founder assignment signals responsibility, not exclusive authorization: all three founders may manage shared applications. Private notes are author-only. An application can exist for an ineligible or expired cycle for research/history, but warnings persist. No application stage may change because AI predicts eligibility, a deadline passes or an organizer updates a website. Only authorized founder action changes application stage; automated system events may update linked alerts and derived readiness warnings.

## Contents

2 Pipeline and transition rules · 3 Ownership and preparation · 4 Notes and files · 5 Submission, results and metrics · 6 Future scope · 7 Interfaces, tests and release

# 2. Canonical application pipeline

| Stage (AGI-03 code) | Entry / usual next stage |
| --- | --- |
| discovered | Founder starts tracker for cycle; under_review |
| under_review | Assess evidence, fit and risk; shortlisted or withdrawn |
| shortlisted | Shared team consideration; approved_internally or under_review/withdrawn |
| approved_internally | Founder records internal decision; preparing |
| preparing | Work on documents/checklist; ready or withdrawn |
| ready | Preparation reviewed; manually submit externally, then submitted; or preparing |
| submitted | Explicit submission recorded; under_evaluation or accepted/rejected/withdrawn |
| under_evaluation | Await organizer; interview_pitch or accepted/rejected/withdrawn |
| interview_pitch | Interview/pitch stage; under_evaluation or accepted/rejected/withdrawn |
| accepted | Document selection/award; completed or withdrawn |
| rejected | Document rejection; archived or justified correction |
| withdrawn | Founder records reason; archived or justified reopening |
| completed | Program/application concluded; archived |
| archived | Retained history; restore to previous stage with reason |

## Transition contract (proposed)

Forward skip of inapplicable stages and return for corrections allowed with logged reason; stage graph validates permitted transitions. Never infer submitted from readiness, accepted from interview or completed from acceptance. Direct jump to submitted/accepted for imported historical application allowed only with explicit historical entry, required submission/outcome metadata or documented unknowns, and audit reason. Rejected/withdrawn reopening only for same cycle if legitimate (correction or organizer permits resubmission); new cohort always new application. Archive retains previous state for restore; archive is not rejection or withdrawal. Proposed schema extension: retain pre-archive stage via immutable status history; derive active state reliably and record event type for correction vs actual transition. No destructive stage rewrite.

# 3. Ownership, tasks and internal milestones

| Feature | Behavior |
| --- | --- |
| Personal bookmark | Unique account/cycle; toggling never changes shared application or other founders' bookmarks. |
| Shared shortlist | Create or update canonical application; visible across all founders; concurrent create returns same record. |
| Assignment | Optional active founder owner; unassigned visible; reassignment audit and notification. |
| Priority | Proposed urgent/high/normal/low; manual internal priority independent of AI fit. |
| Checklist/task | Title, optional description, assignee, due date and status; open/in progress/done/cancelled proposed. |
| Required documents | Seed task suggestions from cycle_document; preserve source link and distinguish official mandatory docs from internal tasks. |
| Internal deadline | Founder-defined preparation milestone, separate calendar event; official date never modified by task edit. |

Task status transition stores completed_at when done, clears on reopening; audit history retained. Due date uses explicit precision and timezone per AGI-09; date-only no fake official time. Proposed schema extension: task date precision/original date and calendar event link; task status history in audit_event. Checklist templates limited to reusable basic task labels, not full document library. New cycle_document requirement after tasks created flags changed checklist rather than silently marking existing tasks complete. Task creation is manual or founder-confirmed batch, not AI action. Cancelled task no longer generates reminders; completion cancels pending reminders. Task owner deactivated → flag unassigned and stop delivery to revoked user; other founders retain access.

## Readiness and pipeline UI

Pipeline Kanban and table show cycle, stage, owner, priority, official deadline, internal deadline, task completion and eligibility/policy/verification warnings. Drag/drop uses same server validation as form; stale expected revision returns conflict and refresh. Details display checklist, activity timeline, evidence, notes, attachments and direct official application link. Proposed ready check: display incomplete required tasks/docs, unconfirmed eligibility, policy incompatibility, source conflicts and deadline status; allow founder acknowledgment for exceptional cases with reason, but never suppress warning or submit externally. Internal approval stage is an explicit team decision record, not multi-party digital voting; advanced approval workflows deferred. Due date after official cutoff shows warning; internal dates never change official schedule.

# 4. Collaboration, evidence and attachments

| Resource | Access and integrity |
| --- | --- |
| Shared note | All founders read/edit under audited policy; author and modification history visible. |
| Personal note | Author only; even equal-permission founders cannot read/search through another user's private note. |
| Comment | Shared discussion; author, timestamp, edited marker; proposed author edits/deletes own comment, others can report or archive via audited action. |
| Attachment | Private file_object + attachment link; all founders access shared application files; authorized signed URL/stream only. |
| Source evidence | Read-only link to immutable snapshot/claim; do not duplicate entire source if reference sufficient. |
| Audit/status history | Immutable event with actor, old/new state, reason, time and request ID; no ordinary edit/delete. |

Attachment flow: request authorized upload, validate type/size, scan/quarantine, store content hash and metadata, link only after clean state. Proposed allowlist PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, CSV, TXT, PNG/JPEG; 20 MB per file subject to storage tests. No macros or executable file preview; sanitize file names and prevent path traversal. Download requires current account, target ACL and active/nondeleted state; short-lived URLs only. Delete attachment link without deleting object used elsewhere; recoverable trash and audited purge follow AGI-01/05. Backup includes referenced objects. No attachment sent to Claude automatically; only task-relevant authorized evidence via AGI-07 when explicitly needed for approved MVP intelligence. Future drafting requires additional consent/data minimization. Private note text not included in shared audit diffs, notifications or assistant cache; audit metadata records action without content. Shared notes/comments sanitized; no unsafe embedded HTML, scripts or untrusted links.

# 5. Submission, outcomes and reporting

Human-controlled workflow: founder reviews requirements and risks, visits organizer's official link, submits outside AGI, returns and explicitly records submission date/time (or known date precision), reference, optional proof and acknowledgment of external submission. Record actor separately from owner. AGI does not upload, sign, email or submit to organizers. For historical imports allow explicit unknown timestamp, mark uncertain and avoid deadline-based metrics where unknown. Status event and current stage update atomically; use unique request key and expected version to avoid duplicate submissions in history.

| Result | Required recording behavior |
| --- | --- |
| Under evaluation / interview | Record source or founder report, date and event as available; organizer schedule via calendar evidence. |
| Accepted | Selection proof or labeled founder report; distinguish accepted program participation from awarded money. |
| Rejected | Outcome date, reason if provided, source/proof or unknown; no invented reasons. |
| Withdrawn | Founder reason, whether previously submitted, audit; no automated external withdrawal. |
| Completed | Program completion date/status and optional summary; funding award remains separate. |
| Funding award | funding_award amount/currency/instrument/status/evidence; distinguish promised, secured and disbursed; only documented secured awards count in secured metric. |

## Metric definitions (AGI-02 MET-01)

In progress = preparing/ready; other pipeline stages reported separately. Submitted = distinct applications with explicit submission event, including later outcomes; count resubmissions separately only if labeled. Success rate = accepted ÷ (accepted + rejected) over distinct resolved applications, including accepted applications later completed/archived; exclude pending and withdrawn; N/A at zero denominator. Use latest valid outcome after corrections, with reporting period defined by outcome date. Missed deadline = tracked actionable application deadline passed without a known timely submission; exclude explicit declined/withdrawn before deadline (proposed), unknown cutoff/submission time marked indeterminate, not all expired opportunities. Secured funding from distinct documented awards, not listed funding or accepted status alone; retain original currency and versioned USD/ETB conversion, avoid counting alternatives or duplicate disbursements. Potential amounts never treated as expected/guaranteed funds. Archive does not remove historical metrics; deleted data follows explicit reporting/retention policy.

# 6. Future features and dependency changes

| Future feature | Required design before implementation |
| --- | --- |
| Reusable document library | Versioned approved company profile, pitch deck, business plan, projections, bios, research, product demo, registration docs, traction and past answers; provenance, expiration, ACL and retention. |
| Reusable answer bank | Question taxonomy, approved text/version, supporting evidence, owner, review date; stale facts flagged, no copied outdated claims. |
| AI drafting | Founder invokes draft using approved information and target criteria; cite facts, mark missing data and estimates, no invented traction/revenue or credentials; editable draft only. |
| Rejection analysis | Distinguish actual organizer feedback from inferred hypotheses; compare prior submitted versions and outcomes, actionable lessons and limitations. |
| Approval workflow | Explicit approvers/quorum, decision record, version lock, change invalidates approval; no quorum assumed in MVP. |
| Advanced application workflows | Multiple applications to same cycle only if future need and organizer rules justify; separate submission attempts and document versions. |

Actual external submission remains human-controlled unless a separate future decision explicitly authorizes a compliant submission integration. No automatic submission is included in current or committed future scope. AGI-05 reserves reusable_document, application_answer and approval_request; defer physical migrations until feature requirements are approved. MVP application details may attach basic documents but must not be marketed as reusable application document management or AI writing.

## Operational safeguards and data gaps

AGI-05 application and application_status_event provide canonical pipeline and history. Proposed extensions for submitted date precision, outcome evidence, explicit readiness acknowledgment, submission attempt history (if needed), award status vocabulary and task precision require reviewed migrations. Retain audit actor, request key and stage version for concurrent updates. Existing profile/eligibility facts (legal jurisdiction, revenue, traction and founder-specific facts) are not confirmed; readiness UI shows unknown rather than filling applications with assumptions. All founder accounts equal; workflow ownership is responsibility, not role-based privilege. Do not send emails/Telegram to organizers; notifications target verified invited accounts only.

# 7. Interfaces, acceptance tests and release

Proposed endpoints: POST /applications (cycle_id, idempotency key) creates/returns canonical record; PATCH /applications/{id} owner/priority with expected version; POST /applications/{id}/transitions stage, reason, required metadata and expected revision; nested tasks/comments/attachments; private/shared notes through entity-scoped note API; bookmark toggle account scoped. GET /applications supports stage/owner/category/date/priority filters, cursor and historical inclusion. Submission/result/award actions explicit and auditable; reject unknown fields, invalid state, revoked accounts and unauthorized file access. No external-submission endpoint. All UI actions share server validators, not client-only safeguards.

| Test ID / trace | Acceptance fixture |
| --- | --- |
| AM-01 / APP-01 | Two founders concurrently start same cycle; one shared application; two separate annual cycles remain separate. |
| AM-02 / APP-01 | Valid transitions, skip with reason, invalid transition blocked, archive/restore preserves prior status. |
| AM-03 / APP-02 | Assign/reassign, task complete/reopen, internal deadline notification and official deadline unchanged. |
| AM-04 / AUTH-03,APP-02 | Private notes isolated in UI/API/search/AI; shared comments visible; malicious file quarantined. |
| AM-05 / APP-03 | Ready never auto-submits; explicit external submission record idempotent; acceptance separate from documented award. |
| AM-06 / MET-01 | Accepted/completed/archived history counted once; zero denominator N/A; missed/unknown cutoff distinct. |
| AM-07 / ADM-01 | Audit event immutable; stale concurrent edit rejected; deleted attachment restored without breaking links. |
| AM-08 / APP-04 | Future drafting/approval/CRM not reachable in MVP; no external submission or outreach action. |

Release requires end-to-end founder workflow, authorization and concurrent edit tests, calendar integration, backup restore with attachments and metrics reconciliation against synthetic fixtures. Proposed priority/task vocabulary, transition graph, ready warnings, metrics edge-case policies and schema extensions are engineering defaults for review. No actual application, file upload, external submission or database migration was executed in preparing this document.
