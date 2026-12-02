# AGI-BATCH-001 final report

| Field | Value |
|---|---|
| Batch | AGI-BATCH-001: integrate AGI-L0-003, then AGI-L0-004, AGI-L0-005 and AGI-L1-001 to AGI-L1-008 |
| Date | 2 December 2026 |
| Model / permission mode | Claude Opus 5.5 (Claude Code), auto mode |
| Repository visibility | Public (D-13); visibility, rulesets and branch protection unchanged |
| Integration base | `main` `9bdce7a` (AGI-L0-003 merged via PR #2) |
| Consolidated draft PR | #3, head `batch/agi-batch-001`. **Draft; not merged** |
| Result | **All ten authorized work orders implemented and verified locally.** The local Release 1.0 candidate passed. Nothing is deployed, nothing has been provisioned, and nothing is production-accepted |

## 1. Executive summary

AGI now has the complete Level 1 manual intelligence library on top of the authenticated foundation:
- an opportunity library with quick capture, full editing and structured filters;
- investor, organization, startup and funding-report directories;
- sources with immutable revisions and private, hash-verified attachments;
- private and shared notes, and change history on every record;
- a personal watchlist, manual assessments and a versioned company profile;
- a calendar with Addis Ababa display;
- manual application tracking with explicit submissions;
- a live dashboard.

It was verified at the AGI-17 benchmark shape: three founders and 1,000 masters with 1,498 cycles. **Every list and search page has a local warm p95 of 44–146 ms**, against the 2 s target. Database and object backups restore exactly.

**What is not done:**
- no hosting, provider accounts or real email;
- hosted performance and recovery are unmeasured;
- 16 engineering decisions (D-32 to D-48) are still "Proposed";
- a manual accessibility review and a manual Firefox pass are still needed.

The next step, AGI-L1-009 (founder acceptance and deployment), was **not started**.

## 2. Work orders

| Order | Scope | Commit | CI on the draft PR | Local gate at completion |
|---|---|---|---|---|
| L0-003 integration | PR #2 merged with a normal merge commit | `9bdce7a` | 46883596444, 46884146832 pass (Node 26) | — |
| AGI-L0-004 | Application shell, design system, nonce CSP, Playwright + axe | `3f693e2` | (included in the next run) | unit 71, db 34, supabase 18, smoke 23, e2e 60 |
| AGI-L0-005 | Local foundation gate (PASS; hosted deferred) | `ed96850` | 46889696908: all 5 pass | + backup drill |
| AGI-L1-001 | Core schema, migration 0002 (32 tables) | `c1c02a5` | — | db 50 |
| AGI-L1-002 | Opportunity library and quick capture | `6385ed9` | all 5 pass | e2e 67 + 1 fixme |
| AGI-L1-003 | Investor and organization directories | `483bdec` | 46896280268: **e2e failed** (Firefox crash on Linux) | e2e 71 + 1 fixme |
| AGI-L1-004 | Startups and funding reports; DEF-L1-002-01 root-caused | `2ad51e6` | 46900304350: all 5 pass | e2e 80, 0 skipped |
| AGI-L1-005 | Sources, private attachments (migration 0003), notes, history | `9956b67` | 46904585990: all 5 pass | supabase 22, e2e 88 |
| AGI-L1-006 | Search, filters, watchlist, assessment, company profile (migration 0004) | `7110fed` | 46908610907: all 5 pass | db 98, e2e 96 |
| AGI-L1-007 | Dashboard, calendar, manual applications | `f8fe8c9` | 46913659268: all 5 pass | db 103, e2e 124 |
| AGI-L1-008 | Local release-candidate verification | this checkpoint | see the PR checks | rc 9, all suites |

Each order has a report in `docs/reports/AGI-<ID>.md`. The commit map and resume notes are in [AGI-BATCH-001-STATUS.md](AGI-BATCH-001-STATUS.md).

The draft PR was updated only with locally verified checkpoints. The one CI failure (`483bdec`) is reported above and was fixed in the following order.

## 3. Final verification (local, Node v22.19.0; CI uses Node 26.14.0)

| Category | Command | Result |
|---|---|---|
| Reproducible install | `pnpm install --frozen-lockfile` | ok |
| Lint / types | `pnpm lint`, `pnpm typecheck` | clean |
| Unit | `pnpm test` | **124 passed** |
| Real PostgreSQL (mocked auth and storage providers) | `pnpm test:db` | **103 passed** |
| Real local Supabase (Auth + Storage) + PostgreSQL + HTTP | `pnpm test:supabase` | **22 passed** |
| Production build + fail-closed smoke | `pnpm build`, `pnpm smoke` | **23 passed** |
| Browser + accessibility (Chromium 1440/768/390, Firefox) | `pnpm test:e2e` | **124 passed, 0 skipped** |
| Release candidate at capacity | `pnpm test:rc` | **9 passed** |
| Dependencies | `pnpm audit --audit-level high` | no high/critical (1 accepted moderate dev-only advisory) |
| Secrets | Gitleaks 8.30.1 over all history before every push | no leaks |
| Specifications | `sha256sum -c SPECIFICATION_SHA256SUMS.txt` | 20/20 OK |
| Hosted checks | — | **deferred**; nothing provisioned |

## 4. Migration inventory

All migrations are applied by the Drizzle migrator and are additive. Re-running them is a no-op (tested).

| Migration | Order | Contents |
|---|---|---|
| `0000_auth_schema` | L0-003 | Schema `agi`; account, invitation, seat reservation (3 seats), session activity, audit event, rate limit |
| `0001_auth_roles_grants` | L0-003 | `agi_runtime` least-privilege role, grants, RLS, append-only audit triggers |
| `0002_level1_core` | L1-001 | 32 Level 1 tables and 34 enums, including CHECKs (precision, exactly-one, amount/currency), version and revision triggers, FORCE RLS on notes and watchlist, and grants with no DELETE on records |
| `0003_attachments` | L1-005 | `agi.attachment` metadata table: allowlist, size, safe-key CHECKs, immutability and state-transition guard, no DELETE |
| `0004_search_filters` | L1-006 | `program_cycle.eligible_stages` plus filter indexes |

Totals: 39 tables in `agi`. Verified on a fresh install, on an upgrade from the authentication-only schema, and on backup and restore.

## 5. Performance and capacity (local, not hosted)

Three concurrent founders, warm, 45 samples per page; 1,000 masters, 1,498 cycles, 21 MB database.

| Page | p95 ms | | Page | p95 ms |
|---|---|---|---|---|
| Library | 98 | | Investors | 54 |
| Library, 3 filters | 146 | | Sources | 44 |
| Library text search | 78 | | Watchlist | 62 |
| Cross-directory search | 66 | | Applications | 44 |
| Opportunity detail | 83 | | Calendar | 241 |
| Dashboard | 53 | | | |

Target (NFR-02 / ADR-09): warm p95 for list/search ≤ 2 s, **met locally**. Hosted latency is unmeasured.

## 6. Backup and restoration results (local)

| Check | Result |
|---|---|
| Database: `pg_dump` 1.37 MB in 0.39 s; restore into a new database in 1.12 s | Identical fingerprints for all 39 tables and per-founder RLS rows; migrations a no-op; runtime role works and DELETE is refused |
| Objects: hash-verified mirror; 5 files deleted then restored in 0.10 s | Downloads return the original bytes; a second restore is a no-op (never overwrites) |
| Procedures | [recovery-and-rollback.md](../operations/recovery-and-rollback.md) |
| Hosted RPO/RTO, encrypted off-site backup workflow (D-20) | **Not implemented or verified** |

## 7. Security, privacy and cost

**Authorization:**
- server-side founder checks on every page, action and API route;
- a default-deny route inventory with a unit test that fails on any unclassified route;
- origin checks on Server Actions;
- the least-privilege database role, with no DELETE on records.

**Privacy:**
- private notes and personal watchlists are protected by FORCE RLS for the acting founder, tested through the data layer, raw runtime SQL and the real server;
- notes never appear in history, audit, search or dashboards.

**Files:**
- private bucket and direct signed upload;
- server-side size, type, magic-byte and SHA-256 verification;
- download links valid ≤ 60 s, issued only after authorization;
- quota and safe names.

**Browser:**
- nonce CSP with `'strict-dynamic'`; `connect-src` adds only the storage origin;
- zero CSP violations across the e2e runs.

**History:** append-only revisions, submissions and status events; immutable assessments and source revisions; optimistic concurrency everywhere.

**Repository hygiene:**
- every push was preceded by Gitleaks over the full history and checks of commit identities (all GitHub noreply);
- no real data, credentials or private files were committed or uploaded to CI;
- the screenshots contain only synthetic data and disposable `@example.test` accounts.

**Cost:** $0. No accounts, billing, paid APIs or provisioning; CI uses free runners only.

## 8. Defects and findings

| ID | Severity | Status | Summary |
|---|---|---|---|
| DEF-L1-002-01 | Medium | **Fixed** (confirmed on Linux CI) | In Firefox, a Server Action redirect from a page with axe-core injected crashed the content process. The test now reloads after the scan |
| DEF-L1-006-01 | Medium | Open (intermittent, local only) | Firefox automation crashed once during an axe scan under parallel load; not seen in CI |
| DEF-L1-007-01 | Medium | Mitigated | After application status/submission actions, a later axe scan crashes Firefox automation. Firefox runs the functional checks, and its scans run in a seeded spec |
| L0-005 local finding | Medium | Founder action | Local Supabase ports listen on 0.0.0.0 with a Docker allow rule for the Public network profile (synthetic data only) |
| GHSA-67mh-4wv8-2f99 | Moderate | Accepted | Dev-only esbuild advisory via drizzle-kit |
| Capacity: calendar unbounded | Low | **Fixed** in L1-008 | Upcoming list and day cells are now bounded |

There are no critical or high defects. All three Firefox items are browser-engine automation crashes; a manual Firefox pass is recommended before acceptance.

## 9. Synthetic UI screenshots

All data is generated by `tests/support/synthetic-seed.ts`. The account shown is a disposable local test founder.

![Dashboard](screenshots/desktop-dashboard.png)
![Opportunity library](screenshots/desktop-opportunity-library.png)
![Opportunity detail](screenshots/desktop-opportunity-detail.png)
![Calendar](screenshots/desktop-calendar.png)
![Applications](screenshots/desktop-applications.png)
![Application detail](screenshots/desktop-application-detail.png)
![Investors](screenshots/desktop-investors.png)
![Startups](screenshots/desktop-startups.png)
![Funding reports](screenshots/desktop-funding-reports.png)
![Sources](screenshots/desktop-sources.png)
![Search](screenshots/desktop-search.png)
![Company profile](screenshots/desktop-company-profile.png)
![Mobile dashboard](screenshots/mobile-dashboard.png) ![Mobile library](screenshots/mobile-opportunity-library.png) ![Mobile calendar](screenshots/mobile-calendar.png)

## 10. Deviations from the batch instruction

- **Local runtime:** Node 22.19 was used locally because a portable Node 26 download was denied, and that denial was respected. CI ran every checkpoint on the pinned Node 26.14.0.
- **Ethiopian calendar:** not built. The batch asks for a Gregorian month view with Ethiopia-local display, implemented as Africa/Addis_Ababa time per CAL-02. The Ethiopian calendar (AGI-09) is deferred.
- **Bookmarks:** personal bookmarks and the watchlist are one per-founder list of opportunities. Other record types are deferred (D-46).
- **Startup stage:** filtering needed the additive structured field `eligible_stages` (migration 0004).
- **Release-candidate verification:** `pnpm test:rc` is local only, not in CI (D-48).

## 11. Decisions needing founder approval

1. **Engineering decisions D-32 to D-48** (status "Proposed"; details in the [decision log](../decisions/decision-log.md)):
   - D-32 to D-38: CSP, routes, tokens, browser testing, unavailable navigation, gate split, CI secret scan.
   - D-39 to D-43: schema and data-layer patterns.
   - D-44: attachments.
   - D-45: notes and history.
   - D-46: search semantics.
   - D-47: calendar, applications and dashboard rules.
   - D-48: release-candidate and recovery tooling.
2. **D-28 remains conditional** on verifying the trusted client-IP header on the chosen host.
3. **Review of draft PR #3.** Merging requires your separate authorization; the agent did not merge it.
4. **Acceptance of the Firefox mitigations** (DEF-L1-006-01, DEF-L1-007-01), plus a manual Firefox pass.
5. **Scope confirmations:** the Ethiopian-calendar deferral, and bookmarks scoped to opportunities.
6. **Local Docker exposure** (L0-005 finding): restrict the Docker rule or bind to 127.0.0.1 on the workstation.
7. **Authorization to begin provisioning** (checklist below) and AGI-L1-009.

## 12. Provisioning checklist (summary)

Full list: [provisioning-checklist.md](../operations/provisioning-checklist.md). **Nothing has been provisioned.**

1. AGI operations account (2SV, offline recovery codes).
2. Provider terms and cost re-check.
3. Supabase Free project (EU), auth settings: no sign-up, confirmation, D-31a password rule, TOTP.
4. Database roles: migrate, then a web LOGIN role with `agi_runtime`.
5. SMTP for auth email.
6. Netlify Free project.
7. Secure environment variables.
8. First founder bootstrap.
9. Hosted MFA verification.
10. Hosted account revocation verification.
11. Hosted session-limit verification.
12. Private storage bucket `agi-attachments`: hosted CSP upload, 60 s links.
13. Backblaze backups (D-20), including the object mirror.
14. Hosted backup and restore test with RTO.
15. GitHub ruleset.

## 13. Remaining steps to Release 1.0

1. Founder review of this report and draft PR #3; approve or revise D-32 to D-48; authorize the merge.
2. Founder authorization to provision items 1–15 (no cost; separate approval per action).
3. Implement and test the encrypted daily backup workflow, database plus object mirror (D-20, items 13–14).
4. Run the hosted foundation gate (L0-005 deferred items): TLS/HSTS, CSP on the hosted origin, MFA, sessions, revocation, trusted client IP (D-28), storage, hosted p95 and RTO.
5. Manual accessibility review and a manual Firefox pass of the capture, application and calendar flows.
6. AGI-L1-009, founder acceptance and initial deployment, **only with explicit authorization**: all three founders capture, search, edit and archive on the hosted site; verify the $0 plan; no critical defects; documented limitations.
7. Until the Level 1 release gate passes, AGI must not receive real confidential data. The UI says so.

**Stopped here as instructed:** AGI-L1-009 and Level 2 were not started, and nothing was deployed.
