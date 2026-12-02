# Adulis Growth Intelligence (AGI)

Private funding intelligence platform for the founders of Adulis Social Commerce. The source code and specifications are public by founder decision (D-13). The deployed application, its data, accounts, credentials and backups are private and invitation-only.

> **Status: Level 0 foundation build (work order AGI-L0-001).** No authentication, database, storage or business features exist yet. **This build is not ready to receive real confidential business data.** It hasn't been deployed anywhere.

## Quick start

Prerequisites: Node.js 26 LTS (see [`.nvmrc`](.nvmrc); Node ≥ 22.12 also runs), and pnpm, whose version is pinned via `packageManager` in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm dev                 # http://localhost:3000
```

Full setup, scripts and verification steps: [docs/development.md](docs/development.md).

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Local development server |
| `pnpm build` / `pnpm start` | Production build / serve it |
| `pnpm lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `pnpm typecheck` | Generate Next.js route types, then `tsc --noEmit` (strict) |
| `pnpm test` | Vitest unit tests |
| `pnpm smoke` | Start the production build and check it over HTTP (run after `pnpm build`) |

## Repository map

```text
src/app/                 Next.js App Router (landing page only)
tests/unit/              Vitest unit tests
scripts/smoke.mjs        Production smoke test
.github/workflows/ci.yml CI: install, lint, typecheck, test, build, smoke, audit (no deploy)
docs/specifications/     AGI-01–20 original specifications (unchanged; see SPECIFICATION_SHA256SUMS.txt)
docs/reconciliation/     Phase 0 reconciliation + Level 0–1 baseline
docs/decisions/          Founder ADR register + engineering decision log
docs/work-orders/        AGI-21 register, individual orders, STATUS.md tracker
docs/operations/         Provider feasibility register
docs/reports/            Work order completion reports
```

## Governance

- Agent and contributor rules: [CLAUDE.md](CLAUDE.md).
- Sequencing authority: [AGI-21 Master Work Order Register](docs/work-orders/AGI-21_Master_Work_Order_Register.md). Current status: [STATUS.md](docs/work-orders/STATUS.md).
- Supplied-package notice: [README-FIRST.md](README-FIRST.md).
