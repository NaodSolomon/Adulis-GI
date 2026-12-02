# AGI-BATCH-001: persistent checkpoint

Updated after every completed work order. Read this first when resuming.

## Current state

| Field | Value |
|---|---|
| Phase | AGI-L0-005 complete (local gate PASS); next is AGI-L1-001 |
| Remote `main` | `9bdce7a23fa7c924eaff9426c5fbf1a3f0972565` (AGI-L0-003 merged via PR #2) |
| Latest verified branch | `work/agi-l0-005` (see the commit map below) |
| Local Supabase | Running (db, auth, kong, mailpit); synthetic data only; safe to reset |
| Tooling | Node 22.19 locally (CI uses Node 26.14.0), pnpm 10.34.9, Docker 29.9.3, Supabase CLI 3.5.0, Playwright 1.65.2 (Chromium + Firefox installed) |

## Work-order map

| Order | Branch | Base | Result | Local gate | Notes |
|---|---|---|---|---|---|
| AGI-L0-003 | `work/agi-l0-003` | `ba3ca87` | merged `9bdce7a` | PASS; CI 46883596444 + 46884146832 (all jobs, Node 26) | Review fixes applied; D-31a |
| AGI-L0-004 | `work/agi-l0-004` | `9bdce7a` | `3f693e2` | PASS: unit 71, db 34, supabase 18, smoke 23, e2e 60 | Shell, tokens, nonce CSP, Playwright |
| AGI-L0-005 | `work/agi-l0-005` | `3f693e2` | see git log | PASS: unit 71, db 35 (incl. backup drill), supabase 18, smoke 23, e2e 60; audit, Gitleaks, checksums | Medium local finding: Docker ports on 0.0.0.0, Public profile allow rule (synthetic data only) |
| AGI-L1-001 … AGI-L1-008 | — | — | — | Not started | |

## How to run all gates (local)

`pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm smoke`, then `TEST_DATABASE_ADMIN_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm test:db && pnpm test:supabase && pnpm test:e2e`, then `pnpm audit --audit-level high`, Gitleaks (`scratchpad/gitleaks/gitleaks.exe git --log-opts=--all --redact`), and `sha256sum -c SPECIFICATION_SHA256SUMS.txt`.

## Pending defects

None open. Accepted: one moderate dev-only esbuild advisory via drizzle-kit (see the AGI-L0-003 integration addendum).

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

## Remaining authorized orders

AGI-L1-001 to AGI-L1-008.

## Exact next action

Create `work/agi-l1-001` from `work/agi-l0-005`. Design the Level 1 schema (AGI-05 + the required S-deltas), migration `0002`, runtime grants and tests.
