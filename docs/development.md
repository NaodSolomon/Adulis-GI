# Development guide

## Prerequisites

| Tool | Version | Source of truth |
|---|---|---|
| Node.js | 26.14.0 (Active LTS); ≥ 22.12 runs | [`.nvmrc`](../.nvmrc), `engines` in [package.json](../package.json) |
| pnpm | 10.34.9 | `packageManager` in [package.json](../package.json). pnpm ≥ 9.7 switches to it automatically |
| Git | any recent | Text files are stored and checked out as LF ([`.gitattributes`](../.gitattributes)) |

Install Node 26 from <https://nodejs.org> or through a version manager such as `nvm`/`fnm`, using `.nvmrc`. Node 26 no longer bundles Corepack. Install pnpm with `npm install -g pnpm@10`, or use an existing pnpm ≥ 9.7, which switches to the pinned version automatically.

## First-time setup

```sh
pnpm install --frozen-lockfile
cp .env.example .env.local   # optional; AGI-L0-001 needs no secrets
pnpm exec next telemetry disable   # once per machine; CI sets NEXT_TELEMETRY_DISABLED=1
```

`--frozen-lockfile` fails if `package.json` and `pnpm-lock.yaml` disagree. That's intentional, for reproducibility. To change dependencies, use `pnpm add -E <pkg>@<exact-version>` on a work-order branch and commit the lockfile.

## Everyday commands

```sh
pnpm dev          # http://localhost:3000
pnpm lint
pnpm typecheck    # next typegen && tsc --noEmit
pnpm test         # vitest run
pnpm build
pnpm smoke        # needs a prior build; uses port 3100 (override with SMOKE_PORT)
```

## Full verification (same sequence as CI)

```sh
pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm smoke && pnpm audit --audit-level high
```

CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs it on pushes to `main` and on pull requests once the repository is pushed. It runs with read-only permissions and no secrets, and it never deploys.

## Environment variables

Only placeholders belong in [`.env.example`](../.env.example). Real values go in git-ignored `.env.local` (local) or the hosting provider's secret store (later work orders). AGI-L0-001 defines no secrets. Every later integration must add its variable names to `.env.example` with placeholder values.

## Branches and commits

- One branch per authorized work order: `work/agi-l0-002`, and so on, from verified HEAD.
- Commit locally. Push, PRs, merges and deployments each need explicit founder authorization (see [CLAUDE.md](../CLAUDE.md)).
- Never commit `.env*` files (other than the example), credentials, real business documents or founder data.

## Troubleshooting

- **`'...\.tools\pnpm\12.x\...' is not recognized`:** pnpm 10 couldn't switch to pnpm 12 on Windows. The project pins pnpm 10.34.9 (decision D-02). Don't change `packageManager` without re-verifying.
- **ESLint peer warnings:** the reviewed exception for three plugins under ESLint 10 is in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) (decision D-03).
- **Spec checksum mismatch after checkout:** run `git config core.autocrlf` and re-checkout. `.gitattributes` should force LF. Then run `sha256sum -c SPECIFICATION_SHA256SUMS.txt`.
