# Local-first development (founder directive, 2 December 2026)

The founders are not available to create infrastructure accounts yet. Development therefore continues **locally**, against real local equivalents of the approved architecture (D-17), without any hosted account. **Hosted verification is deferred, not waived.**

Founder action items are collected in one place: [provisioning-checklist.md](provisioning-checklist.md).

## 1. Local architecture

```text
Browser ──HTTP──► Next.js 16 (local `next dev` / `next start`)
                    ├─ proxy.ts: session refresh + default-deny routing
                    ├─ Server Components / Server Actions / Route Handlers ─► requireFounder* guards
                    │      ├─ Supabase Auth (local GoTrue via `supabase start`)  ◄── same API as hosted Supabase
                    │      └─ PostgreSQL 17 (local Supabase database), schema "agi", runtime role agi_runtime
                    └─ Mailpit (local email capture) receives confirmation and recovery emails
```

| Concern | Local stand-in | Hosted target (deferred) |
|---|---|---|
| Authentication | Supabase CLI 3.5.0 local stack: GoTrue v2.199.0, Kong, Mailpit (`pnpm supabase:start`) | Supabase Auth (hosted project) |
| Database | Local Supabase PostgreSQL 17.12; disposable per-test databases | Supabase PostgreSQL (Free, EU region) |
| Auth email | Mailpit captures all mail; nothing is delivered externally | Dedicated Gmail SMTP (D-17) |
| Hosting | `next start` on 127.0.0.1 | Netlify Free |
| Secrets | Local development keys from `supabase status` (never committed) | Netlify environment variables, Supabase dashboard |
| CI | Jobs defined for unit, real PostgreSQL and real local Supabase (run once the branch is pushed) | GitHub Actions (public repository, free) |

## 2. Temporary environmental limitations

- No hosted Supabase project, Netlify site, Backblaze bucket or Gmail account exists. Nothing was provisioned.
- Local Supabase differs from hosted Free in documented ways. Hosted Free lacks native session timeouts (AGI enforces its own anyway). Hosted email limits, SMTP behaviour, pooler/IPv4 connectivity and pausing can't be reproduced locally.
- The local stack's email rate limit was raised to 100/hour **for local testing only** (`supabase/config.jsonc`). Hosted limits are configured separately.
- Docker Desktop is required for the local stack. If it's unavailable, the unit and real-PostgreSQL suites still run (the PostgreSQL suite needs any PostgreSQL 17 server).

## 3. What proceeds without hosted accounts

- Authentication and authorization (AGI-L0-003): implemented and tested against local Supabase.
- Application shell and design system (AGI-L0-004).
- Level 1 schema and manual intelligence features (L1-001…L1-007) on local PostgreSQL, using synthetic data only.
- Private file storage (AGI-L1-005): the local stack now runs Supabase Storage. `pnpm supabase:start` seeds the private `agi-attachments` bucket (`supabase seed buckets`). Real-storage tests are in `tests/integration/supabase/storage.supabase.test.ts`. Only synthetic files may be uploaded.

## 4. Provider-dependent functionality (needs live verification before any release)

| Capability | Local evidence | Hosted verification still required |
|---|---|---|
| Invite-only account creation with sign-up disabled | Real local GoTrue | Same settings on the hosted project |
| Email verification and password recovery | Real local GoTrue + Mailpit | Delivery via Gmail SMTP to three founder addresses; spam placement; template configuration |
| TOTP MFA enrollment, challenge and enforcement | Real local GoTrue | Hosted project with MFA enabled |
| Revocation: ban blocks refresh; DB denies immediately | Real local GoTrue | Hosted ban semantics |
| Session idle/absolute limits | AGI database (provider-independent) | Behaviour under hosted latency and cold starts |
| Connection pooling (`prepare: false`, transaction pooler) | Not exercised | Supabase pooler from Netlify functions |
| Backups and restore | L0-002 prototype only | Hosted drill (AGI-L0-005) |

## 5. Production release restrictions

- **No real confidential business data** in any environment until the Level 1 release gate.
- No deployment until AGI-L0-005 (foundation release gate) and founder authorization.
- A green local test run is not production readiness. The infrastructure remains **documented-only**, not production-verified.
- Production with missing or invalid configuration fails closed: protected routes return "service unavailable" (smoke-tested).

## 6. Local environment isolation (finding from AGI-L0-005)

- The Supabase CLI publishes the local database (`54322`), API (`54321`) and Mailpit (`54324`) on **all interfaces**. There is no CLI option to bind them to 127.0.0.1.
- The local database uses well-known development credentials.
- On this workstation, the Windows network profile was **Public**, and an inbound **allow** rule "Docker Desktop Backend" existed for that profile. Other devices on the same network may therefore be able to reach the local stack.
- **Policy:** the local stack only ever holds synthetic data.
- **Founder actions:** restrict that firewall rule, or stop the stack (`pnpm supabase:stop`) on untrusted networks.
