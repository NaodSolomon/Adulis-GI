# AGI-15 — Technical System Architecture

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Architectural objectives and constraints

AGI is a standalone, private, single-workspace application for three founders. The initial release supports 1,000 opportunities/cycles plus related records and English inputs, source-backed intelligence, deterministic eligibility and analytics, and asynchronous AI processing. It must remain usable without Claude. AGI-01–14 are the functional baseline; AGI-16–20 will finalize security, QA, infrastructure, delivery and Codex instructions. This architecture proposes implementation choices, not a deployed or validated system.

| Constraint | Architecture response |
| --- | --- |
| $0 incremental monthly target | Consolidate runtime and DB; use credit-aware AI, bounded jobs and free-tier candidates; validate quotas and no automatic overage before go-live. |
| 24/7 intended access | Cloud-hosted private web; durable jobs and scheduled catch-up; actual provider availability and cold starts unverified. |
| 3 equal founders | Invitation-only individual accounts; app authorization everywhere; no public registration; separate machine identities. |
| 1,000 initial records | Relational indexes, cursor pagination, SQL aggregation and full-text search; avoid distributed infrastructure prematurely. |
| Evidence and audit | Immutable source snapshots, revisioned claims, typed links, transactionally consistent writes, protected recovery. |
| Independent deployment | Separate Git repo, database, auth project, storage, credentials and environment from Adulis commerce. |

## Architectural decision

Propose a TypeScript modular monolith with a separate logical worker runtime (same repository and application services). Do not adopt microservices, Kubernetes, Redis, a vector DB or a dedicated analytics warehouse for MVP. Use PostgreSQL for relational data, search, durable queue and notification outbox; private object storage for files. The logical split between web and worker protects latency and enables constrained scheduled execution. Provider-specific hosting selection is deferred to AGI-18; do not claim a free-tier combination meets requirements until measured.

## Contents

2 Stack decisions; 3 Context and runtime topology; 4 Modules and repository; 5 API contracts; 6 Data and consistency; 7 Async jobs and AI; 8 Integrations, security and recovery; 9 Deployment and operational limits; 10 Release gates and decision register.

# 2. Proposed technology stack and trade-offs

| Layer | Proposed implementation and reason |
| --- | --- |
| Language / runtime | Strict TypeScript, supported Node.js LTS, pnpm workspace, lockfile; exact versions pinned after compatibility/security checks. |
| Web and API | Next.js App Router + React, server route handlers and server-side auth; same-origin REST, no browser DB credentials. Node runtime, not edge-only, for parser/DB compatibility. |
| UI | Tailwind CSS + accessible headless components, TanStack Table/Query where useful, lightweight chart library with data table fallback; tokens from AGI-14. |
| Validation / contracts | Zod typed request/response and AI schemas; OpenAPI 3.1 contract generated or checked from schemas; shared generated client. |
| Data | PostgreSQL-compatible managed database; Drizzle ORM + versioned SQL migrations; explicit SQL for aggregate/search/queue logic. Numeric decimals serialized as strings. |
| Authentication | Managed auth adapter with invite/email verification/password reset, conditional Google/MFA. App-owned account/invite seat registry; provider identity is not workspace authorization. |
| Search | PostgreSQL full-text search, normalized names, optional pg_trgm after capability check; no paid embeddings required for MVP. |
| Jobs / files | PostgreSQL durable leases/outbox; isolated Node worker, bounded parser processes; private S3-compatible or equivalent adapter. |
| AI / notification | Claude Platform server-side API adapter; email provider adapter, Telegram Bot API adapter, in-app notifications in DB. |
| Tests / delivery | Vitest, PostgreSQL integration tests, Playwright, accessibility checks, GitHub Actions, reproducible Docker builds and documented native local setup. |

Alternative: a separately deployed NestJS API provides strong module conventions and independent scaling but adds deployment, auth and networking overhead. A single Next.js runtime is simpler at three accounts; retain application service boundaries so API can later move. Serverless handlers alone cannot reliably run long crawls/OCR; use durable segmented jobs with a separately triggered worker. Managed auth reduces password-handling risk but introduces quota and portability considerations; never hand-roll password hashing or trust a client-side session alone. A static-only site cannot safely implement required private server functionality. Verify library licenses, runtime support, security advisories and provider limits before lock-in.

Reference: Next.js deployment and route handlers, https://nextjs.org/docs/app/getting-started/deploying and https://nextjs.org/docs/app/getting-started/route-handlers (checked 30 Nov 2026). PostgreSQL row locking and text search: https://www.postgresql.org/docs/current/sql-select.html and https://www.postgresql.org/docs/current/datatype-textsearch.html. These document capabilities, not a guaranteed free hosting deployment.

# 3. Runtime topology and trust boundaries

```text
Founder browser (3 invited accounts)
        | HTTPS + secure session
        v
Private Next.js web / REST API ---- Auth adapter
        | application services / authorization
        v
PostgreSQL <----> Private object storage adapter
        ^                   (snapshots, attachments, backups)
        | durable jobs, transactional outbox
Scheduled trigger ---> Bounded worker runner
                          |--> isolated fetch / parse sandbox
                          |--> Claude API (budget guard)
                          |--> email / Telegram delivery
                          |--> backup / retention tasks
```

Browser communicates only with web/API and authorized short-lived file access; no Claude, bot, database or service credentials in frontend bundle. Web handles validation, auth, CRUD, search, job enqueue and read projections; worker handles remote fetch, file parsing, AI calls, reevaluation, monitoring, notification and backup. Both use shared services, but distinct scoped database roles and credentials. Scheduler authenticates with a restricted machine secret or signed identity; no public arbitrary task endpoint. Worker validates job type and payload independent of caller.

| Boundary | Control |
| --- | --- |
| Browser / web | TLS, Secure/HttpOnly/SameSite cookies, session verification, CSRF protection, CSP, request limits, no private CDN cache. |
| Web / database | Parameterized SQL, scoped roles, transaction-level checks; migration role separated from runtime; pool connections. |
| Worker / remote content | Only submitted scopes; block local/private/reserved IPs, revalidate DNS/redirects, cap bytes/time/depth; parser isolated with no secrets or unrestricted network. |
| Worker / AI and providers | Minimal task data, budget reservation, timeouts/rate limits, structured output validation, provider response audit without secrets. |
| Storage / download | Private bucket, random object keys, immutable snapshots, auth before signed URL or protected streaming; short TTL, revoke future access. |

Long work never depends on a browser remaining open. External requests may fail, jobs persist, and workers resume idempotently. If free-tier runtime cannot host a continuous worker, use a verified scheduled bounded runner with checkpoints and durable leases. No keep-alive abuse or reliance on personal laptop for production uptime.

# 4. Domain modules and repository layout

| Module | Owns / exposes |
| --- | --- |
| identity, access, audit | Accounts, invites, sessions, author-private resources, roles, action audit, trash governance. |
| taxonomy, profile | Controlled codes, mapping versions, confirmed Adulis facts, profile and rubric revisions. |
| sources, ingestion, evidence | Source scope, immutable artifacts, jobs, claim resolution, dedup candidates, merge and entity revision. |
| opportunities, matching | Masters/cycles, terms, requirements, benefits, availability, deterministic eligibility/fit/risks. |
| calendar, notifications | Event precision/timezone, forecasts, reminders, account preferences, outbox and delivery attempts. |
| applications | Canonical cycle application, tasks, status history, notes, attachments and awards. |
| investors, startups, organizations | Identity, preferences, affiliations, funding transactions and participation links (AGI-11/12). |
| market, search, assistant | Observations, deterministic runs, authorized query projection, cited AI analyses and threads (AGI-13). |
| operations | Budget, worker leases, provider adapters, backup/recovery, health and configuration. |

```text
apps/web/             # routes, views, API composition
apps/worker/          # bounded job runner, scheduler adapter
packages/domain/      # pure rules, taxonomy, scoring, time, metrics
packages/services/    # use cases, authorization, transactions
packages/db/          # schema, migrations, repositories, SQL
packages/contracts/   # validation, OpenAPI, typed clients
packages/adapters/    # auth, fetch, parsers, storage, AI, email, bot, FX
packages/ui/          # tokens and reusable components
fixtures/ tests/      # synthetic sources, unit/integration/e2e
infra/ docs/specifications/ scripts/
```

Dependencies point inward: UI/worker → services → domain and ports; adapters implement ports; DB mappings isolated from UI. No client imports server secrets, provider SDK or raw DB queries. Modules use explicit service calls/events, not uncontrolled cross-module updates. Domain events written in same transaction as business state and consumed by retryable jobs. Shared error codes, clock and decimal utilities enable deterministic testing. Avoid premature package fragmentation: physical folders may start together if boundaries remain enforceable.

# 5. API and client contract

REST base `/api/v1`; prior AGI-06–13 route examples are resource-relative aliases for this prefix, not additional public routes. JSON with typed response fields; IDs opaque UUID, decimal values strings, timestamps ISO 8601 UTC, dates separately typed with original precision/timezone. Errors use `{code, message, request_id, field_errors?}` without stack or private existence leak. Lists use cursor, bounded `limit` (default 25, max 100 proposed), stable sort plus ID, typed filters, next_cursor. Query changes reset cursor. Client never calculates canonical eligibility or sums from partial pages.

| API group | Representative operations |
| --- | --- |
| Auth / profile | invitations, accounts/revoke, session, preferences, profile versions, rubrics; provider callbacks validated. |
| Sources | POST /ingestions; GET /ingestions/:id; retry/resume/cancel; /sources/:id/snapshots; /entities/:id/claims; resolve/merge actions. |
| Opportunities | /opportunities, /cycles/:id, /cycles/:id/assessments, evaluate, overrides, recommendations, comparisons, bookmarks, archive/restore. |
| Calendar / notifications | /calendar range and filters, /internal-events, /notifications/read, notification-preferences, Telegram enroll/disconnect. |
| Applications | /applications, /:id/transitions, tasks/comments/attachments, explicit submission/result/award actions; no external submit endpoint. |
| Market | /investors, /startups, /organizations, /funding-reports, /market/metrics, /market/compute, /market/analyse. |
| Search / assistant | /search, /saved-searches, /assistant/threads, /messages, /analyses; authorized retrieval and citations. |
| Operations | /usage, /audit, /trash, /recovery; machine-only bounded scheduler trigger and health endpoints. |

Mutations validate session and authorization, schema, current revision and business invariants. Return 201 create, 202 queued with job ID, 400 malformed, 401 unauthenticated, 403 forbidden or 404 scoped resource not found, 409 revision/identity conflict, 422 invalid business input, 429 limit, 503 transient dependency. Idempotency keys for batch/create/transition/external actions; scope to actor + operation + payload hash, reject conflicting reuse. Use expected revision or If-Match for edits; no last-write-wins. File upload uses preauthorized bounded upload or streamed request, validates type/hash/size then finalizes; quarantine until checks pass. No direct raw SQL, arbitrary filter expressions or AI-generated write endpoints.

# 6. Data architecture, search and consistency

AGI-05 is the logical source of truth; all extension proposals in AGI-06–13 require a reconciled schema change ledger before migrations. PostgreSQL enforces unique keys, FKs, typed registry, checks and transactional updates. Decimal numeric for money; UTC timestamptz for exact instants, separate raw source date, precision and timezone. No null-to-zero coercion. Physical indexes: active cycle status/deadline, category joins, current assessment profile/rubric/revision, source due checks, job state/next attempt, notification schedule dedup, unique transaction/participant, investor/startup normalized name, observation scope. Verify actual query plans with synthetic fixtures.

| Operation | Consistency boundary |
| --- | --- |
| Publish extraction | Snapshot persisted first; validate claims and identity; transaction inserts/links entities, revisions, evidence and assessment/notification outbox. Failed write rolls back; orphan storage reconciled. |
| Update profile / rubric | New immutable version + active pointer + reevaluation jobs in one transaction; outdated assessments marked stale; old versions retained. |
| Update deadline | New event revision + invalidation of old schedules + new schedule generation event; worker rechecks revision immediately before dispatch. |
| Merge identity | Lock both canonical IDs in deterministic order, rewire links, enforce uniqueness, preserve redirect and evidence; manual decision on ambiguous duplicates. |
| Funding calculations | Read versioned qualifying data; snapshot/run manifest records input revisions, filters and algorithm; no duplicated participants or mixed origins. |
| Private notes / search | Author scope enforced before query, snippets and AI retrieval; shared index cannot disclose private note text to another account. |

Use full-text search with per-entity projections containing authorized fields and source metadata. English configuration, normalized aliases, exact identifiers and optional similarity extension; filter first, rank then paginate. For private notes use author-scoped query/index and do not copy into shared projection. Update projections transactionally or mark stale and rebuild via jobs; verify results against canonical access at response time. AI assistant retrieval starts with structured SQL and full-text evidence chunks; cap context size and allow abstention. Vector embeddings optional future only if accuracy benefit and cost justified.

# 7. Durable jobs, scheduling and AI budget

Use durable queue records with type, payload schema version, idempotency/dedup key, status, next_attempt_at, attempt count, lease token/expiry, checkpoint and sanitized error. Claim bounded batches transactionally using row locks such as `FOR UPDATE SKIP LOCKED`; never hold DB transaction open over external calls. Lease heartbeat (AGI-09 proposed 2-minute lease), fencing token checked before completion; expired lease reclaimed. Work is at-least-once; handlers use unique keys and checkpoints for effectively-once database effects. External delivery ambiguity is recorded, not guaranteed exactly once. Retry transient errors with bounded exponential backoff/jitter, permanent error quarantine, manual retry and cancellation at safe checkpoints.

| Job | Trigger / behavior |
| --- | --- |
| Ingestion | Founder submission → snapshot → parse → extraction → validate/dedup → publish → assess; per-item partial success. |
| Source monitoring | Staggered weekly due checks; unchanged content hash skips AI; changed facts enqueue targeted work; catch up after outage. |
| Assessment / metrics | Profile, rubric, source or manual change; batch recompute with revision fence; do not promote stale run over newer state. |
| Calendar / notifications | Poll target 5 minutes, due outbox leases; six reminder offsets; cancel obsolete revisions; verified recipients only. |
| Analysis / assistant | Authorized evidence retrieval, task-relevant inputs, structured response, citations and budget checks; response persisted. |
| Backup / housekeeping | Daily if supported, weekly independent encrypted copy, manual recovery export, retention checks and restore drill. |

Budget guard uses monthly credit allocation confirmed in Claude Console, provider spend cap, no auto-recharge, DB atomic reservation of conservative maximum cost before each AI call, reconcile actual usage and record ambiguous failures conservatively. Reserve margin for in-flight jobs, reset by documented credit window, never assume subscription token equals API key. No AI calls on unchanged source or standard calculations. On quota/credit outage, queue becomes budget_paused, preserve checkpoints, manual CRUD and deterministic services continue. No independent AI web search/tool calls by default. AGI-07 defines prompt templates and validation; no model can write SQL, send notifications, mutate data or retrieve arbitrary private content.

# 8. External integrations, security and recovery

| Adapter | Contract / failure behavior |
| --- | --- |
| Auth | Verify session subject, invite binding, email proof, reset, revoke; Google/MFA conditional feasibility; app account active check per request. |
| Storage | put/get/head/delete, hash and private download; staged/quarantined uploads; no public bucket. |
| Fetch / parse | Scope allowlist, bounded streams and time, content hash, safe redirects and DNS; PDF/DOC/XLS/image parsers in constrained sandbox, no macros/external resources. |
| Claude | generate typed output, token usage, model/prompt version, timeout, error category; official API key only, server-side. |
| Email / Telegram | Send minimal notifications to verified invited accounts; delivery ID/status; Telegram notification-only with one-time binding; no external outreach. |
| FX / calendar | Rate/source/date with native fallback; IANA zones and tested Ethiopian/Gregorian conversion, unknown cutoff preserved. |
| Scheduler / backup | Authenticated bounded trigger, catch-up, encrypted DB + object manifest backup, restore verification and audit. |

Security baseline: default deny, session revocation check, equal founder roles, author-private data isolation, no secrets in logs or UI, least privilege, CSRF, XSS sanitization, SQL injection prevention, SSRF and upload limits, dependency scans, rate limits and immutable audit within app access boundary. Bootstrap first invited account via one-time operator script with hashed token and verified email; no default credentials; atomically enforce three seats. AGI-16 defines final threat model. Revoking a user blocks future download signing; already issued short-lived URLs have bounded residual exposure, so sensitive files may use protected streaming.

Backup plan: logical PostgreSQL dump + immutable object manifest/checksums + required schema/version metadata, encrypted with separately held recovery key; protect storage and access logs. Never store secrets in dumps as app settings. Daily automated if provider supports, weekly independent verified copy and on-demand recovery. Restore isolated environment, verify record counts, FKs, hashes, access, revisions, notifications paused until reconciliation; rotate secrets if incident. Target RPO 24h with daily backup (weekly fallback explicitly disclosed), RTO 4h pending measured drill. No production recovery without tested procedure.

# 9. Deployment, operations and free-tier feasibility

Use local dev with PostgreSQL and fake provider adapters; optional Docker Compose for integration, no production data. Staging uses isolated database/storage/auth and synthetic fixtures; production separate project credentials, private subdomain and noindex (not security). CI: lint/typecheck → unit/domain fixtures → fresh DB migrate and integration → browser/accessibility → build and dependency/secret scan. Review migration SQL, take backup, apply forward-compatible expand/contract changes, deploy pinned artifact, smoke test auth and queue; rollback app safely, never blindly reverse destructive migration. Use separate migration identity and operational runbook.

| Resource / risk | Required pre-production validation |
| --- | --- |
| Web/runtime | Private dynamic Node support, free quota, cold starts and terms for internal business use; no automatic charge. |
| Database | Storage and connection limits; pool, indexes, queue contention, inactivity/pause, backup/restore. |
| Object storage | Raw snapshots, uploads, backups, egress and retention; measure representative corpus size and hard limits. |
| Worker / scheduler | Five-minute reminder target and weekly monitoring; bounded invocation duration and durable checkpoints; catch-up tests. |
| Email / bot | Verified sender/recipient, deliverability and limits, bot binding and retry; actual three-founder tests. |
| Claude / FX | Verified credits, spending controls, model pricing/limits and FX source terms; no surprise billing. |

Sizing example (not provider quota): 1,000 cycles × 2 snapshots × 250 KiB ≈ 488 MiB raw snapshots alone; 100 uploads × 5 MiB = 500 MiB more, before revisions/backup/egress. Measure actual storage and compression, not only row counts. Proposed ingestion cap 100 URLs/batch, 20 MB/file from AGI-06; bounded per-host concurrency and daily byte/job caps; allow quotas to pause new ingestion without deleting historical evidence. Monitor job lag, failed/stale sources, delivery, DB/storage use, AI reserved/actual spend, p95 latency and backup age with redacted structured logs and in-app health. Target ≤2s p95 list/search under AGI-02 conditions, scheduler p95 in-app enqueue ≤10 min (AGI-09 proposed). Availability 24/7 target, no SLA. If no compliant free service meets requirements, record gap and request founder decision on reduced cadence/capacity or budget before launch; never silently remove requirements.

# 10. Architecture decision register and release gates

| Decision | Status / validation |
| --- | --- |
| ADR-01 modular monolith + worker | Proposed; verify Node runtime, bounded jobs and module dependency tests. |
| ADR-02 PostgreSQL and SQL search/queue | Proposed; verify provider compatibility, migration/locking/replay and 1,000-record query plans. |
| ADR-03 managed auth + app access registry | Proposed; validate invite-only, 3-seat race, revoke, reset and Google/MFA feasibility. |
| ADR-04 provider ports and private objects | Proposed; validate storage caps, downloads, backup and portability. |
| ADR-05 Claude budget guard | Approved objective, implementation proposed; verify eligible API credits, cap, no auto-recharge. |
| ADR-06 free hosting selection | Open for AGI-18; no provider committed and no guaranteed $0 outcome. |

| Test / trace | Release evidence |
| --- | --- |
| ARC-01 / NFR-01, AUTH | Auth negative tests for every route/file/AI search; 3-seat concurrency; private note isolation. |
| ARC-02 / ING,MAT,NOT | Source-to-cycle-to-assessment-to-deadline flow; crash/replay, stale revision and reminder race fixtures. |
| ARC-03 / INV,STU,TRN | Cross-entity identity and transaction integrity; reproducible market calculations with source scope. |
| ARC-04 / NFR-02,04 | 1,000+ records, bounded jobs, measured queries; AI outage and budget-pause manual path. |
| ARC-05 / NFR-03,05 | Restore isolated backup with object checksums; scheduler downtime recovery and provider failure drill. |
| ARC-06 / NFR-06,07 | Responsive/accessibility tests, clean install/build, contract checks and production secret scan. |

Implementation order: reconcile AGI-05 schema and AGI-06–13 extensions; select and verify infrastructure; build foundation and vertical manual source-to-calendar slice; add AI, market, workflow and monitoring; validate all P0 requirements before MVP release. AGI-19/20 will detail work orders and gates. Reference: Claude Platform API credits, https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers and https://platform.claude.com/docs/en/api/rate-limits (checked 30 Nov 2026); account-specific credits and settings remain unknown. Framework, libraries, runtime topology, endpoints, limits and sizing are proposed engineering decisions. No source code, migrations, cloud deployment, cost measurement or live integration test was executed for this specification.
