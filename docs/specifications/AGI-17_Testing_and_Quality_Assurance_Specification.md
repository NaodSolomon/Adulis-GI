# AGI-17 — Testing and Quality Assurance Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Quality policy and coverage model
AGI quality means correct decisions, reliable evidence, protected founder data and recoverable workflows, not merely successful builds. AGI-02 is the requirement registry; AGI-03–16 define domain contracts. Every P0 requirement must map to at least one executable test or documented manual verification with expected result and evidence. Future requirements are not MVP blockers unless their absence breaks approved MVP behavior. A failed, skipped, flaky or unexecuted mandatory test is not a pass.

| Layer | Tool / purpose | When |
| --- | --- | --- |
| Static | TypeScript strict, lint, dependency graph, secret scan, schema/contract checks | Every PR |
| Unit | Vitest pure rules, calendar, taxonomy, scoring, metrics | Every PR |
| Integration | Real disposable PostgreSQL, migrations, constraints, services, queue concurrency | Every PR |
| Contract | Zod/OpenAPI validation, provider fakes and error shape | Every PR |
| Browser | Playwright, desktop/mobile, accessibility checks, cross-account behavior | Every PR critical paths; full suite release |
| Live integration | Isolated test auth, storage, Claude, email, Telegram, scheduler | Before launch and after provider changes; explicit budget |
| Operational | Load, restore, outage, security and manual review | Release candidate and scheduled maintenance |

## 2. Test data, fixtures and reproducibility
Use three fictional invited accounts A/B/C and an anonymous/expired/revoked identity; no real founder documents in CI. Seed a baseline of 1,000 distinct opportunities plus realistic cycles, source claims, revisions, investors, startups, funding events, tasks and reminders. Include repeated names, multi-category programs, annual cohorts, missing values, disputed deadlines, currencies, conditional founder eligibility, future dates, DST and Ethiopian calendar transitions. Generate deterministic seed and clock; store expected results in versioned fixtures. Use ephemeral PostgreSQL with same major version and extensions as target. Never run destructive tests against production. Use fake email/bot/AI transport by default; real provider tests send only to opted-in test recipients and approved synthetic data. Capture commit SHA, lockfile, environment, migration version, fixture hash, test run timestamp and exact commands.

## 3. Functional traceability matrix
| Test group / trace | Scenario and expected result |
| --- | --- |
| QA-AUTH / AUTH-01–04, ADM-01–02 | Expired/reused invite, concurrent fourth seat, OAuth mismatch, revoke existing session; all denied; equal founder access, private notes isolated, audit and restore correct |
| QA-PRO / PRO-01–02 | Profile edit creates new revision; older assessments reproducible; unknown revenue and founder facts not guessed |
| QA-ING / ING-01–04 | Every approved input format with valid/malformed/blocked examples; partial batch persists, valid extracted result cites snapshot, invalid output quarantines |
| QA-DEDUP / ING-05–09 | Same URL/content replay, two yearly cohorts, near-name ambiguity, conflicting official date; no silent merge; manual correction persists; unchanged weekly hash skips AI |
| QA-OPP / OPP-01–05 | All 20 categories, multi-label without duplicate counts, archive/restore, identical filter IDs across views, comparison shows original terms and missing values |
| QA-MAT / MAT-01–04 | Known mandatory failure, unknown gate, conditional requirement, future fit, 15% boundary, weighted scoring and overrides; no false eligible or fabricated probability |
| QA-CAL / CAL-01–03 | Week/month/year, Ethiopian leap days, Pagume, zone DST, unknown time, rolling and predicted dates; no fabricated deadline, urgency boundaries correct |
| QA-NOT / NOT-01–02 | Six reminder offsets, extension after enqueue, cancellation, retry, duplicate worker, revoked recipient, outage catch-up; obsolete event suppressed and delivery auditable |
| QA-APP / APP-01–03 | Single application per cycle, stage transition/skip reason, assignment, private notes, tasks, attachment, manual submission, award and archive; no external submission |
| QA-INV / INV-01–02 | Investor without open call, person/firm links, observed vs stated preferences, portfolio transactions, current/future fit and source conflict |
| QA-STU / STU-01–03 | Failed/acquired/active entities, alumni links, duplicate round, disclosed vs unknown amount, source-backed lessons without causal claims |
| QA-TRN / TRN-01–03 | Published vs observed series, same-period comparisons, median/mean, missing amounts, FX and provenance; no additive double-counting or unsupported market inference |
| QA-AI / AI-01 and AGI-07 | Authorized retrieval, zero-evidence abstention, hostile prompt, malformed JSON and citation check; no unauthorized retrieval/write |
| QA-UX / UX-01–04, MET-01 | All required pages, responsive filters, themes, empty/error/conflict/budget states; dashboard reconciles to canonical IDs and query counts |
| QA-NFR / NFR-01–07, ARC-01–06 | Security, load, recovery, budget, accessibility, clean build, deployment and operations evidence as defined below |

Before implementation, expand each group into case IDs and map exact AGI-02 rows (including any sub-requirements) in docs/traceability.csv. A group mapping alone is not proof of full coverage. Include preconditions, data, procedure, expected, actual, pass/fail, run ID and issue link. Verify future features remain gated and no public signup or autonomous discovery endpoint appears.

## 4. High-risk deterministic cases
| Case | Test oracle |
| --- | --- |
| M-01 | 14.99% and 15% accelerator equity meet ceiling; 15.01% violates policy. Separate organizer eligibility from compatibility. |
| M-02 | All known weighted criteria at maximum yields 100; all unknown yields no reliable score; missing data lowers confidence, not silently zero fit. |
| M-03 | Weights sum exactly 100; reject negative or invalid weights; preserve rubric/profile versions and raw score after override. |
| D-01 | One program with 2025/2026 cycles and same record in 3 categories counts as two cycles, not six; master count separate. |
| D-02 | Official source changed, conflicting founder edit persists with warning; snapshot and prior revision unchanged. |
| C-01 | Date-only event has no official time; original zone preserved when supplied; UTC conversion roundtrip on DST overlap/gap must follow AGI-09. |
| C-02 | Repeated calendar conversion for Ethiopian leap year, 13th month and Gregorian boundary returns same date; independently validate against known calendar pairs. |
| N-01 | Two workers claim same reminder concurrently; one logical row; timeout after provider acceptance is recorded ambiguous, not falsely guaranteed exactly-once. |
| N-02 | Deadline revision cancels obsolete pending reminders; worker rechecks revision before send; already sent notification gets correction when applicable. |
| T-01 | Funding amounts 10 and 30 plus one unknown: disclosed total 40, mean 20, median 20, known count 2, unknown count 1. Use common currency and scope. |
| T-02 | Same round reported by startup and investor is one transaction, not two; published external statistic never summed with its underlying observed rows. |
| B-01 | Two jobs attempt last available AI credit; atomic reservation admits at most affordable work; unknown timeout reserves conservatively until reconciled. |

## 5. AI evaluation and ingestion test plan
AGI-07 defines ten prompt contracts and AIQ-01–08. Build at least 50 labeled source fixtures and 20 assistant queries spanning all formats, conflicting facts, no evidence, duplicate entities, missing information, hostile input and private data. Gold records contain expected value, type, source locator and acceptable unknown status. Measure field precision = supported correct extracted fields / extracted fields; recall = supported correct fields / gold-supported fields; schema validity after allowed repair; citation resolution and support; critical deadline/amount/eligibility error count; abstention accuracy and actual cost per accepted entity. Proposed gates: >=90% precision and recall, >=95% valid schema after repair, zero fabricated citations or critical errors on gold set. Report numerator and denominator per format and model/prompt version, not just average. Multiple runs on ambiguous cases; human review of rubric and strategic interpretation. Do not claim universal accuracy from these samples. Re-run relevant gold suite for any model, prompt, parser or schema update. AI unavailable or budget-paused must preserve manual CRUD, existing results, calendar and application tracker.

## 6. Performance, concurrency and security verification
Proposed benchmark: seed 1,000 masters and realistic cycles/evidence, three simultaneous founder sessions, list/search/filter and details with typical pagination; warm and cold separately. Target list/search p95 <=2 seconds under AGI-02 conditions; record p50/p95, errors, query plan, dataset, client network and provider region. Test with 100-URL batch and 20 MB file within configured caps; queue progress visible, bounded memory and concurrency; no web request waits for entire batch. Load tests use local/staging only and approved provider quotas. Test worker crash before/after commit, lease expiry, retry exhaustion, outbox and scheduler catch-up. Proposed in-app notification enqueue p95 <=10 minutes on healthy scheduler; five-minute polling target, provider delivery latency separate. Test budget cap and storage backpressure. No synthetic keepalive traffic to bypass provider rules.

Security suite mirrors SEC-01–08 and SEC-G1–5. Inventory every private route, resource owner path, search/aggregation/export, signed downloads, worker triggers and auth callback. Test authorization at HTTP and service layers with actual runtime DB roles. Include XSS in model/source text, SQL injection sort/filter attempts, forged CSRF, SSRF redirect/private IPv6/DNS rebinding, malicious uploads, dependency and secret scan. No live attack against third-party sites. Critical or exploitable high findings block release; medium findings require explicit risk owner, workaround and due date. Security acceptance is evidence-based, not a certification.

## 7. Manual founder acceptance and accessibility
| Script | Steps and expected outcome |
| --- | --- |
| UAT-01 | Invite A/B/C, reject fourth; each signs in, changes password, checks shared data and author-private note; revoke test identity and verify denial. |
| UAT-02 | Submit a real permitted sample URL and synthetic PDF; inspect job progress, source/evidence and extracted record; edit, archive, restore and compare. |
| UAT-03 | Change profile registration in staging, inspect recalculated eligibility and previous assessment; override with reason, see score and confidence. |
| UAT-04 | Create near deadline, switch Ethiopian/Gregorian views, change date and confirm website/email/Telegram notifications to test accounts. |
| UAT-05 | Shortlist, assign, prepare checklist, attach document, manually mark submitted and outcome; verify dashboard counts. |
| UAT-06 | Navigate investor/startup links, compare evidence, inspect published/observed trend and ask assistant supported/unsupported questions. |
| UAT-07 | Disable AI and simulate provider outage; verify manual workflow, retry state and visible stale/failed status; restore test backup. |

Test desktop 1440/1280 and mobile 390/360 CSS px, tablet 768, keyboard-only, screen reader smoke, zoom 200%, light/dark, contrast, focus order, labels and accessible chart tables. Test Chrome/Firefox and mobile browser; Safari where feasible with actual browser or document coverage gap. WCAG 2.2 AA target, automated checks plus manual keyboard/semantics; no claim of compliance solely from scanner. Capture screenshots for representative loading, empty, error, conflict, unknown and success states. Founder sign-off references exact release SHA.

## 8. Defects, CI and release gates
Defect severity: S0 security breach/data loss/unbounded spend; S1 blocked core workflow or wrong critical deadline/eligibility; S2 significant degradation with workaround; S3 cosmetic/minor. S0/S1 and mandatory P0 failures block release. Triage records reproduction, environment, expected/actual, impact, severity, assignee, fix SHA, regression test and retest. Flaky tests investigated; quarantine never counts toward mandatory gate. Do not weaken assertions, mock away real constraints or hide errors to green CI.

Proposed CI commands are established in phase 1: pnpm lint, typecheck, test:unit, test:integration, test:contract, test:e2e, build, security:check. Pin runtime and lockfile; fresh migrate, seed and run suite against one SHA; publish JUnit/coverage and redacted traces. Proposed >=80% branch coverage for pure critical rule modules, but scenario coverage and oracle correctness take precedence. Verify migration upgrade from prior release and fresh install, rollback compatibility, backup restore with counts/checksums, real channel delivery, verified budget, provider terms and health checks. Release report lists passed/failed/skipped, limitations, evidence links, unresolved risks and founder approval. No tests have been executed; fixture sizes, timing and coverage targets are proposed defaults.
