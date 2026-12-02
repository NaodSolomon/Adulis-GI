# AGI-06 — Knowledge Ingestion Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## Purpose and authority

Define a reliable path from founder-supplied knowledge to published, source-backed intelligence. The system must ingest opportunities, investors, organizations, startups, funding transactions and reports without inventing data or creating duplicate cohorts. This specification implements AGI-01 §3, AGI-02 ING-01–09 and NFR-01/04, AGI-03 taxonomy and AGI-05 §§3–8, 10–11. AGI-07 defines AI contracts; AGI-08 defines evaluation; AGI-09 owns calendar updates.

| Scope | Decision |
| --- | --- |
| Discovery | Only founder-supplied URLs, files, text and bounded directories; no autonomous internet research in MVP. |
| Publication | Automatically publish structurally valid records with evidence; unverified data labeled extracted. Review is exception-based, not a compulsory approval step. |
| Monitoring | Weekly checks of enabled URL sources; immutable revisions; preserve expired cycles and historical reports. |
| Language | English only for interface and supported input. Other-language materials are flagged for manual English translation or replacement. |
| Budget | Additional spend $0; stop external AI before budget limit; retain manual workflows and completed work. |
| Access | Three invited founders, equal shared permissions; scoped worker identities. No public uploads or data routes. |

## Operating model

Submit → validate → queue → fetch or unpack → immutable snapshot → parse and segment → extract → classify → resolve identities → validate evidence → publish → evaluate → notify. Each arrow is a recoverable step. A failed sibling source cannot roll back a successful item. Existing records remain usable when retrieval, AI or storage is degraded.

## Contents

2 Input contracts and limits · 3 Queue and retrieval · 4 Extraction and evidence · 5 Deduplication and publication · 6 Monitoring and corrections · 7 Interfaces, tests and release conditions

# 2. Input contracts and proposed limits

| Input | Processing and fallback |
| --- | --- |
| Single/batch HTTP(S) URLs | Normalize, scope, fetch permitted HTML/PDF; capture canonical URL and redirects. Manual upload/paste if login or access blocked. |
| Website directories | Discover links only inside submitted host/path scope. Preview discovered count and cap; off-scope links may be shown but require founder submission. No recursive internet crawl. |
| PDF | Extract text page-by-page; image-only pages via bounded vision/OCR when available; retain page and region locators. |
| DOC/DOCX | Parse text/tables; legacy DOC sandbox conversion or explicit unsupported state with DOCX/PDF fallback. Never execute macros. |
| XLS/XLSX/CSV | Parse cells, sheet/row/column; preserve raw values and displayed text; no formula execution or external workbook links. CSV encoding errors flagged. |
| Text, pasted article | Preserve original text and optional source URL, publication date, title and author; distinguish founder assertion from official source. |
| Email/newsletter | Upload EML or paste content; parse headers/body and approved attachments; do not access an inbox or follow tracking URLs automatically. |
| Screenshot | PNG/JPEG; image extraction with bounding region; low legibility flagged, no invented text. |
| Social post | Public URL or supplied screenshot/text; preserve author/date if available; no private profile scraping, login bypass or automation of social accounts. |

## Configurable starting limits (engineering proposals)

100 URLs per batch; directory depth 2, up to 100 permitted pages per run; 20 MB per file; 200 PDF pages, 10,000 spreadsheet rows per file; max 2 active fetches per host and 2 AI calls per workspace. Stream uploads, enforce decompressed byte and archive-entry limits; reject encrypted/malformed files with clear remediation. Larger inputs may be split into child jobs; never silently truncate. Tune limits after free-tier load tests; no unlimited crawling promise.

# 3. Queue and retrieval contracts

| State | Transition / invariant |
| --- | --- |
| queued | Durable job/item created with idempotency key; no work before commit. |
| fetching | Worker obtains lease, checks scope, downloads or reads uploaded object. |
| extracting | Snapshot committed; parser and AI stages use same snapshot and version. |
| categorizing | Map validated fields to AGI-03 controlled codes; unknown codes not invented. |
| deduplicating | Resolve entities and candidate cycle identity; hold uncertain matches separately. |
| evaluating | Record published; queue AGI-08 evaluation; pending result visible. |
| completed / partial | All work done or some child items failed/held; counters derived, not optimistic. |
| failed / cancelled | Error and remediation stored; cancellation stops new work, not committed records. |
| budget_paused | Preserve checkpoint and reservation status; resume only after allowance confirmed. |

## Reliability and security

Use ingestion_job and ingestion_item (AGI-05). Unique request idempotency key scoped to initiator; retry same key returns original job. Same source per job unique; snapshot reuse by source/hash. Claim due work with atomic lease, heartbeat and fencing token; expired leases recover without duplicate writes. Proposed retry schedule 1, 5, 30 minutes plus jitter for transient failures, then manual retry; respect Retry-After. Permanent errors (unsupported format, permission denial, invalid scope) do not loop. Checkpoints store stage, snapshot, parser version and safe error code.

Fetcher: allow HTTP(S) only; reject credentials in URLs, local/private/link-local/metadata addresses and unsafe ports. Resolve and validate DNS/IP at every connection and redirect, block DNS rebinding, limit redirects/time/bytes, disable ambient cookies and credentials. Fetch sandbox has no internal network route. Respect access terms, robots where applicable and rate limits. Never defeat CAPTCHA, paywalls or login. Uploaded files MIME-sniffed, scanned/quarantined; no active HTML, executable documents or arbitrary script execution. Use private storage; sanitize displayed text and links. Do not send secrets or raw untrusted HTML into logs.

# 4. Extraction, provenance and validation

## Snapshot and parsing

Store source_snapshot with hash of original bytes, MIME, byte count, fetched time, publisher date if supplied, ETag and metadata; source_check records each check even when hash reused. For HTML calculate a separate normalized main-content fingerprint (versioned algorithm) to ignore navigation churn; preserve original snapshot and never treat stripped content as canonical. Segment by heading/page/row with stable segment IDs and bounded overlap; preserve table headers and references. Long documents use map extraction per segment, then deterministic aggregation plus bounded reconciliation. Keep parser output separate from original; record parser version, partial coverage and unsupported regions.

| Validation group | Required behavior |
| --- | --- |
| Identity | Type, name, organizer/identity clues and evidence; insufficient identity remains unresolved, not a fabricated cycle. |
| Dates | Original text, calendar, timezone, precision and certainty; reject impossible dates, ambiguous numeric dates stay unresolved. |
| Finance | Decimal strings, currency, min/max, pool vs recipient, cash vs in-kind, alternatives; never guess currency or zero. |
| Eligibility | Preserve source wording; parse typed AND/OR predicates; unknown requirements remain flagged. |
| Taxonomy | Controlled codes, multi-label, at most one primary; unresolved classifications retained for manual edit. |
| Evidence | Each factual value has snapshot and resolvable locator; verify excerpt/region against parsed source; no invented citations. |
| Safety | Reject unexpected fields, embedded instructions, unsafe URLs, invalid references; sanitize before rendering. |

## Evidence claims and authority

Create evidence_claim per fact; immutable value, locator, snapshot, observed time and verification. Resolve at field level via claim_resolution. Official terms for the exact cohort generally outrank organizer marketing, then credible reporting, aggregators and social posts; a newer unrelated cohort cannot overwrite the old one. Compare normalized units, dates and applicability before declaring conflict. When official sources disagree or chronology is unclear, retain both and mark conflicting; do not silently choose. Founder-provided corrections are labeled manual, not official verification. Cite original material and date even when access later fails.

# 5. Entity resolution and auto-publication

| Entity | Exact / safe match | Uncertain match |
| --- | --- | --- |
| Source | Canonical URL (preserve semantic parameters), or matching upload hash | Different domain, syndicated copy or ambiguous redirect |
| Organization/investor/startup | Verified identity and canonical site, or previously confirmed alias | Similar name/country; individual vs firm; rebrand/acquisition |
| Opportunity master | Confirmed organizer + normalized stable program identity | Similar names with different operators, scope or renamed programs |
| Program cycle | Master + official cycle identifier or uniquely proven cohort/round | Year alone, recurring dates, regional tracks, unknown cohort |
| Funding transaction | Confirmed startup + unique round/award identity | Repeated coverage, undisclosed amount, announcement vs closing |

Exact matches link additional evidence. Similarity signals (normalized name, host, country, dates, program text) produce merge_candidate; proposed threshold 0.85 for candidate review, not automatic merge. Never merge solely on AI confidence or name. If ambiguity blocks identity, stage item partial and show candidate; otherwise publish separately flagged possible duplicate and exclude from aggregate totals until resolved. Merge transaction preserves alias, evidence, revisions and backlinks; refuse conflicting applications or cycles until founder selects resolution. Allow audit-backed correction of a mistaken merge; no destructive cascade.

## Atomic publish transaction

Validate extraction against AGI-07 schema, resolve stable entity IDs, create/upsert canonical entities, write evidence/claim resolution and entity_revision, cycle_source and typed child records; create outbox work for evaluation/calendar/index update. Commit as one transaction per coherent entity/cycle; if validation fails roll back only that unit. Publication uses published + extracted (or actual verification) and independent availability; no claim of current eligibility until evaluated. Preserve historical cycle even when closed. Replayed extraction uses stable event/request key; a new source may add evidence without adding a duplicate opportunity. Any required schema extension must be migrated and tested before rollout.

# 6. Weekly monitoring and manual correction

| Condition | System action |
| --- | --- |
| Unchanged | Conditional request via ETag/Last-Modified where supported; hash or normalized content match skips AI; record check. |
| Changed | Snapshot new bytes; compare affected fields, process changed sections and dependencies; retain old claims. |
| New cohort | New cycle under existing master, separate dates/terms; previous records unchanged. |
| Deadline extension | Resolve authoritative new date; update event revision + schedule via AGI-09; alert subscribed founders. |
| Cancellation/closure | Confirm explicit source; update availability; retain application history, cancel applicable reminders. |
| Inaccessible | Record failure; prior facts preserved with stale/unavailable evidence flag; do not infer cancellation. |
| Conflicting | Preserve all claims; flag and notify; mark impacted evaluations stale; unresolved deadline handled conservatively. |

Schedule next_check_at seven days after successful weekly check, stagger by host; retry transient failures independently without shifting all sources. Run daily catch-up for due checks after downtime. Uploaded files/pasted text are immutable; only linked permitted URLs monitored. Founder may disable monitoring, request recheck or submit revision. For near deadlines, show last-checked timestamp and manual refresh action; weekly cadence is not real-time verification.

## Edit and override rules

Each editable canonical field shows current selected value, evidence, history and manual/automatic origin. Founder edit writes new claim_resolution and entity_revision with actor, reason and time. New extraction cannot silently overwrite manual choice; display difference and offer keep manual, accept source, or mark unresolved. Material changes (terms, eligibility, dates, category, benefits) trigger re-evaluation; note edits do not. Deleted/archived items are not resurrected by replay without explicit restore; incoming evidence may be retained as staged change. Source deletion respects referenced history and retention policy.

# 7. Interfaces, QA and release conditions

Proposed internal API contracts (route names provisional): POST /ingestions accepts kind, sources or upload IDs, scope and idempotency key; returns job ID and accepted/rejected item counts. GET /ingestions/{id} returns aggregate and per-item status, attempt, error and published entity links. POST retry/cancel/resume actions check authorization and state. GET /sources/{id}/snapshots and /entities/{id}/claims expose evidence only to authenticated users. POST claim-resolution and merge-candidate actions require expected revision, decision and reason; stale revision returns conflict. No synchronous AI request in browser; all secrets server-side.

| Test ID / trace | Acceptance fixture and expected result |
| --- | --- |
| KI-01 / ING-01 | Each input type parses supported English fixture; protected URL and corrupt file show explicit fallback. |
| KI-02 / ING-02 | Crash after snapshot and before publish; retry reuses snapshot, one cycle only. Partial batch retains success. |
| KI-03 / ING-03–04 | Fake citation or invalid amount fails field validation; valid entity published extracted with locators. |
| KI-04 / ING-05 | Same program 2025/2026 gives one master/two cycles; similar name different operator no auto-merge. |
| KI-05 / ING-06–07 | Contradictory official deadlines retained; manual correction survives refresh; revision history queryable. |
| KI-06 / ING-08 | Unchanged content zero AI calls; extension reschedules, cancelled source does not delete records. |
| KI-07 / ING-09,NFR-01 | SSRF redirect, private DNS, hostile file and prompt injection blocked; off-scope link not fetched. |
| KI-08 / NFR-04 | Budget reservation denied; job pauses; manual CRUD and existing knowledge remain available. |

Observe queue age, item success/partial/failure, fetch bytes, snapshot growth, duplicate candidates, stale sources and AI tokens/cost. Release requires fixtures, 100-link bounded batch, authorized downloads, crash/replay tests and free-tier capacity measurements. Proposed limits, similarity threshold, parser/vision libraries, retention and job infrastructure remain unverified engineering choices. No crawling or live ingestion was executed in preparing this document.
