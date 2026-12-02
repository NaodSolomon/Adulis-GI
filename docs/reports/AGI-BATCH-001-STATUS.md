# AGI-BATCH-001: persistent checkpoint

Updated after every completed work order. Read this first when resuming.

## Current state

| Field | Value |
|---|---|
| Phase | AGI-L1-005 complete; next is AGI-L1-006 |
| Consolidated draft PR | #3 (head `batch/agi-batch-001`, do not merge) |
| Remote `main` | `9bdce7a23fa7c924eaff9426c5fbf1a3f0972565` (AGI-L0-003 merged via PR #2) |
| Latest verified branch | `work/agi-l1-005` (see the commit map below) |
| Local Supabase | Running (db, auth, kong, mailpit, storage with private bucket `agi-attachments`); synthetic data only; safe to reset |
| Tooling | Node 22.19 locally (CI uses Node 26.14.0), pnpm 10.34.9, Docker 29.9.3, Supabase CLI 3.5.0, Playwright 1.65.2 (Chromium + Firefox installed) |

## Work-order map

| Order | Branch | Base | Result | Local gate | Notes |
|---|---|---|---|---|---|
| AGI-L0-003 | `work/agi-l0-003` | `ba3ca87` | merged `9bdce7a` | PASS; CI 46883596444 + 46884146832 (all jobs, Node 26) | Review fixes applied; D-31a |
| AGI-L0-004 | `work/agi-l0-004` | `9bdce7a` | `3f693e2` | PASS: unit 71, db 34, supabase 18, smoke 23, e2e 60 | Shell, tokens, nonce CSP, Playwright |
| AGI-L0-005 | `work/agi-l0-005` | `3f693e2` | `ed96850` (CI 46889696908: all 5 jobs pass) | PASS: unit 71, db 35 (incl. backup drill), supabase 18, smoke 23, e2e 60; audit, Gitleaks, checksums | Medium local finding: Docker ports on 0.0.0.0, Public profile allow rule (synthetic data only) |
| AGI-L1-001 | `work/agi-l1-001` | `ed96850` | `c1c02a5` | PASS: unit 71, db 50, supabase 18, smoke 23, e2e 60 | Migration 0002 (32 tables), RLS notes, revisions |
| AGI-L1-002 | `work/agi-l1-002` | `c1c02a5` | `6385ed9` (CI all 5 jobs pass) | PASS: unit 75, db 63, supabase 18, smoke 23, e2e 67 + 1 fixme | Opportunity library; open Firefox defect DEF-L1-002-01 |
| AGI-L1-003 | `work/agi-l1-003` | `6385ed9` | `483bdec` (CI 46896280268: e2e FAILED, Firefox crash on Linux; other 4 jobs pass) | PASS: unit 83, db 70, supabase 18, smoke 23, e2e 71 + 1 fixme | Investor/organization directories |
| AGI-L1-004 | `work/agi-l1-004` | `483bdec` | `2ad51e6` (CI 46900304350: all 5 jobs pass) | PASS: unit 91, db 79, supabase 18, smoke 23, e2e 80 (0 skipped) | Startups, funding reports; DEF-L1-002-01 fixed (confirmed on Linux CI) |
| AGI-L1-005 | `work/agi-l1-005` | `2ad51e6` | see git log | PASS: unit 110, db 89, supabase 22, smoke 23, e2e 88 (0 skipped) | Sources, private attachments (migration 0003), notes, history; D-44, D-45 |
| AGI-L1-006 … AGI-L1-008 | — | — | — | Not started | |

## How to run all gates (local)

`pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm smoke`, then `TEST_DATABASE_ADMIN_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm test:db && pnpm test:supabase && pnpm test:e2e`, then `pnpm audit --audit-level high`, Gitleaks (`scratchpad/gitleaks/gitleaks.exe git --log-opts=--all --redact`), and `sha256sum -c SPECIFICATION_SHA256SUMS.txt`.

## Pending defects

DEF-L1-002-01: root-caused in AGI-L1-004. In Firefox (Windows and Linux), a Server Action redirect from a page with axe-core injected crashes the content process. The test reloads after the scan, so Firefox runs the flow everywhere. A manual Firefox check of quick capture is kept for the release gate. No open defects. Accepted: one moderate dev-only esbuild advisory via drizzle-kit (see the AGI-L0-003 integration addendum).

## Deferred hosted checks

See the [provisioning checklist](../operations/provisioning-checklist.md) (items 2–15).
- D-28 is conditional on hosted trusted-proxy verification.
- HSTS/TLS and CSP on the hosted origin are unverified.

## Architectural decisions (this batch)

| ID | Decision | Status |
|---|---|---|
| D-31a | Password policy | Approved |
| D-32 | Nonce CSP | Proposed |
| D-33 | AGI-14 routes | Proposed |
| D-34 | Tokens | Proposed |
| D-35 | Playwright | Proposed |
| D-36 | Unavailable navigation | Proposed |
| D-37 | Local/hosted gate split | Proposed |
| D-38 | CI secret scan | Proposed |
| D-39–D-42 | SQL-first schema, no polymorphism, RLS notes, archive + optimistic concurrency | Proposed |
| D-43 | Data-layer pattern | Proposed |
| D-44 | Attachments (direct-to-storage, server verification, 60 s downloads) | Proposed |
| D-45 | Notes and change history in the UI | Proposed |

## Remaining authorized orders

AGI-L1-006 to AGI-L1-008.

## Exact next action

Create `work/agi-l1-006` from `work/agi-l1-005`. Build search and filters across the opportunity library:
- filters: geography, stage, funding type/amount, equity, deadline window, eligibility, verification, priority, attendance and application status (once applications exist in L1-007, or leave that filter out until then);
- bookmarks/watchlist on `watchlist_entry` (FORCE RLS, per founder);
- manual relevance;
- an editable company profile with immutable `profile_version` history.

Notes must stay out of shared search results (D-41). Inventory any new routes and enable Watchlist and Company profile in navigation. Then change the unavailable-navigation example in `e2e/shell.spec.ts`: "Calendar" stays unavailable until L1-007. Add DB and e2e tests. After any axe scan that is followed by a Server Action redirect, reload the page (DEF-L1-002-01).
