# AGI-BATCH-001: persistent checkpoint

Updated after every completed work order. Read this first when resuming.

## Current state

| Field | Value |
|---|---|
| Phase | AGI-L1-007 complete; next is AGI-L1-008 |
| Consolidated draft PR | #3 (head `batch/agi-batch-001`, do not merge) |
| Remote `main` | `9bdce7a23fa7c924eaff9426c5fbf1a3f0972565` (AGI-L0-003 merged via PR #2) |
| Latest verified branch | `work/agi-l1-007` (see the commit map below) |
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
| AGI-L1-005 | `work/agi-l1-005` | `2ad51e6` | `9956b67` (CI 46904585990: all 5 jobs pass) | PASS: unit 110, db 89, supabase 22, smoke 23, e2e 88 (0 skipped) | Sources, private attachments (migration 0003), notes, history; D-44, D-45 |
| AGI-L1-006 | `work/agi-l1-006` | `9956b67` | `7110fed` (CI 46908610907: all 5 jobs pass) | PASS: unit 113, db 98, supabase 22, smoke 23, e2e 96 (run 2; run 1 had 1 Firefox crash, DEF-L1-006-01) | Filters, watchlist, assessment, search, company profile; migration 0004; D-46 |
| AGI-L1-007 | `work/agi-l1-007` | `7110fed` | see git log | PASS: unit 124, db 103, supabase 22, smoke 23, e2e 124 (run 1); run 2: **124 passed, 0 skipped** | Calendar, dashboard, applications; D-47; DEF-L1-007-01 mitigated |
| AGI-L1-008 | — | — | — | Not started | |

## How to run all gates (local)

`pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm smoke`, then `TEST_DATABASE_ADMIN_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm test:db && pnpm test:supabase && pnpm test:e2e`, then `pnpm audit --audit-level high`, Gitleaks (`scratchpad/gitleaks/gitleaks.exe git --log-opts=--all --redact`), and `sha256sum -c SPECIFICATION_SHA256SUMS.txt`.

## Pending defects

DEF-L1-002-01: root-caused in AGI-L1-004. In Firefox (Windows and Linux), a Server Action redirect from a page with axe-core injected crashes the content process. The test reloads after the scan, so Firefox runs the flow everywhere. A manual Firefox check of quick capture is kept for the release gate. Open: DEF-L1-006-01 (medium, intermittent): the Playwright Firefox build (Windows) crashed its content process once during an axe scan of `/opportunities` under parallel load; 1 of 2 full runs failed, 20 of 20 isolated runs passed. No retries were added; not seen in CI. DEF-L1-007-01 (medium, browser engine): once the Playwright Firefox build has run the application status/submission Server Actions, a later axe scan crashes the content process. Mitigated: Firefox runs the functional checks, and its scans run in `a11y-workflow.spec.ts`; a manual Firefox pass of the application flow is needed at the release gate. Accepted: one moderate dev-only esbuild advisory via drizzle-kit (see the AGI-L0-003 integration addendum).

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
| D-46 | Search and assessment semantics | Proposed |
| D-47 | Calendar, applications and dashboard rules | Proposed |

## Remaining authorized orders

AGI-L1-008 only.

## Exact next action

Create `work/agi-l1-008` from `work/agi-l1-007`. Run the local release-candidate verification (batch §18):
- **Data:** three synthetic founders and at least 1,000 opportunity masters with cycles and related intelligence, generated by a reproducible seed script against a disposable local database.
- **Performance:** measure local warm p95 latency for the key pages and queries, kept separate from hosted latency.
- **Recovery:** database backup and restore including storage objects; migration compatibility.
- **Checks:** concurrency, cross-user isolation, file authorization, revocation, the full gate, the secret scan and screenshots of synthetic data.

Then write docs/reports/AGI-L1-008.md and the final docs/reports/AGI-BATCH-001.md. Don't mark it production-accepted.
