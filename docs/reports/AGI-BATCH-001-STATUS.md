# AGI-BATCH-001: persistent checkpoint

Updated after every completed work order. Read this first when resuming.

## Current state

| Field | Value |
|---|---|
| Phase | AGI-L0-003 integration (pre-merge review) |
| Remote `main` | `ba3ca8707da893df22f0b77e25e6f1cfc6ed2208` |
| Current branch | `work/agi-l0-003` (base `ba3ca87`; first commit `f3c8528`) |
| Local Supabase | Running (db, auth, kong, mailpit); synthetic data only; safe to reset |

## Work-order map

| Order | Branch | Base SHA | Result SHA | Local gate | Notes |
|---|---|---|---|---|---|
| AGI-L0-003 | `work/agi-l0-003` | `ba3ca87` | pending | Local pass (68/32/18/20) | Integration in progress |
| AGI-L0-004 | — | — | — | Not started | |
| AGI-L0-005 | — | — | — | Not started | |
| AGI-L1-001 … AGI-L1-008 | — | — | — | Not started | |

## Pending defects

None open.

## Deferred hosted checks

See [provisioning-checklist.md](../operations/provisioning-checklist.md) items 2–15. D-28 is conditional on hosted trusted-proxy verification.

## Exact next action

Finish the AGI-L0-003 pre-push review (independent security review, CI workflow review, secret scan), push `work/agi-l0-003`, open the PR, and wait for the `verify`, `db-integration` and `supabase-integration` jobs.
