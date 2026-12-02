# AGI-L0-002 feasibility prototype (THROWAWAY)

> **Not production code.** Synthetic data only. The schema in `schema.mjs` loosely mimics the S01/S02 seat, invitation and audit shapes and a simplified Level 1 catalogue so behaviour can be measured. The reviewed AGI-L0-003 / AGI-L1-001 schemas will replace it. Don't import anything from here into the application.

## What it proves (locally, against real PostgreSQL)

| ID | Check |
|---|---|
| P1 | drizzle-kit generated SQL migration applies to a fresh PostgreSQL database through the Drizzle migrator; re-running is a no-op |
| P2 | Separate migration and runtime roles: the runtime role can append to `audit_event` but cannot update or delete it, drop or create tables, or read migration state |
| P3 | Ten concurrent seat reservations on separate connections: exactly three succeed and a later fourth is rejected (`FOR UPDATE SKIP LOCKED` over three fixed seat rows). P3b: an expired pending seat is reclaimed before counting |
| P4 | Invitations store only a SHA-256 token digest, expire after 48 h and redeem exactly once under eight concurrent attempts; expired and unknown tokens are rejected |
| P5 | Capacity: 1,000 opportunity masters, 2,000 cycles, 10,000 evidence rows, 2,000 directory entities, 3,000 notes, 20,000 audit events |
| P6 | Warm list and search latency, local only (informational, not a hosted measurement) |
| P7a–b | `pg_dump` with a read-only backup role (`pg_read_all_data`), AES-256-GCM encryption, tamper and wrong-key detection, restore into a clean database, per-table row-count and content-hash comparison, grants preserved |
| P7c | Proposed production design: the dump is encrypted to an [age](https://age-encryption.org) **public key** (as CI would), and only the matching offline private identity can decrypt it |

Latest results: [`evidence/proof-results.json`](evidence/proof-results.json).

## Run

Requires a local PostgreSQL installation (only its binaries are used). The script creates its own temporary cluster with trust authentication bound to `127.0.0.1`, then stops and deletes it. No existing database or service is touched.

```sh
pnpm install --ignore-workspace --frozen-lockfile
PG_BIN="C:/Program Files/PostgreSQL/18/bin" node run.mjs      # PROOF_PORT defaults to 55432
pnpm run generate                                              # regenerate migration (should report no changes)
```

## Limits

- Local PostgreSQL 18.1, not a hosted provider. Connection pooling, network latency, provider roles and IPv4/IPv6 constraints are **not** exercised here.
- Synthetic text is highly repetitive, so the dump compresses far better than real documents would. Backup size here is a lower bound.
- The encryption key is random per run and held in memory. Key custody for real backups is a founder decision (see the AGI-L0-002 report).
