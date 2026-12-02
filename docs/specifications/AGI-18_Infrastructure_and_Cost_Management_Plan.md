# AGI-18 — Infrastructure and Cost Management Plan

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Budget and feasibility decision
The approved incremental operating budget is $0; existing Claude subscription is not a new AGI expense. AGI must be cloud accessible without a personal laptop, with a private site, durable jobs, weekly monitoring, reminders, backups and three founders. Free-tier access does not imply an uptime SLA or entitlement to continuous compute. AGI-15 proposes Node/Next.js, PostgreSQL and a logical worker. This plan selects a conditional pilot path and explicitly blocks production if no compliant free configuration passes every mandatory requirement. No paid plan, domain, credit purchase or billing method may be activated without founder authorization.

## 2. Provider screening (public documentation checked 30 November 2026)
| Candidate | Published capability / constraint | Decision |
| --- | --- | --- |
| Render free web | Node/Docker web; idle spin-down after 15 minutes; worker/cron services are paid | Pilot web only; not evidence of always-on worker |
| Supabase Free | 500 MB database, 1 GB storage; low-activity projects can pause; independent exports recommended | Pilot database/auth/private objects; verify limits, pause, SMTP and role behavior |
| Cloudflare Workers Free | Bounded CPU, request and Cron Trigger quotas | Candidate scheduler or thin trigger only; do not assume Node parser compatibility |
| Vercel Hobby | Restricted to personal/non-commercial use | Exclude for internal startup business use absent written permission |
| Email provider (Resend or equivalent) | Free quota subject to verified sender/domain and recipient restrictions | Conditional; must send to all three verified accounts without buying domain |
| Telegram Bot API | Notification adapter, no interactive assistant | Candidate; test actual private binding and delivery |
| Claude Platform | Eligible subscribers may claim monthly API credits; account eligibility and billing separate | Conditional official API key, verify credit balance and disable overage |

Proposed pilot: Render web + Supabase PostgreSQL/auth/storage, with a separately triggered bounded worker proof-of-concept. Candidate scheduler uses Cloudflare Cron or provider-supported scheduler; a trigger does not supply persistent Node compute. Explore whether a bounded authenticated Node runner can execute work on supported infrastructure within terms, CPU/memory and timeout limits. Do not use synthetic traffic to prevent sleep. If worker cannot run reliably, retain manual queued execution for development only; production gate remains blocked. An alternative worker-compatible deployment may be approved after benchmark; changing runtime topology requires an ADR against AGI-15. A dedicated paid worker or always-on host is a fallback only with explicit budget revision.

## 3. Source register and verification checklist
Public docs are evidence of published limits, not account-specific availability or pricing guarantees. Recheck at deployment and retain screenshots/date/plan/region in private ops record. Source URLs:
- Render free services: https://render.com/docs/free ; pricing/compute examples https://render.com/hosting/docker
- Supabase pricing https://supabase.com/pricing ; pausing https://supabase.com/docs/guides/platform/free-project-pausing ; backup https://supabase.com/docs/guides/platform/backups
- Cloudflare Workers limits https://developers.cloudflare.com/workers/platform/limits/ ; pricing https://developers.cloudflare.com/workers/platform/pricing/ ; spend https://developers.cloudflare.com/workers/platform/spend-management/
- Vercel pricing https://vercel.com/pricing ; terms https://vercel.com/legal/terms
- Resend pricing https://resend.com/pricing (sender/domain and actual quota still to verify)
- Claude credits https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers ; pricing https://platform.claude.com/docs/en/about-claude/pricing ; rate limits https://platform.claude.com/docs/en/api/rate-limits
- Telegram API reference for implementation review: https://core.telegram.org/bots/api

| Check | Evidence needed before committing provider |
| --- | --- |
| Business use and region | Terms allow AGI internal company use; region available to founders; account identity and owner documented |
| Billing | Free plan enabled, no auto-upgrade/recharge, hard quota or app-side stop, no mandatory fee; screenshot of settings |
| Runtime | Node version, request/time/memory/file limits, cold-start p95, worker execution and scheduler jitter tested |
| Database/auth | PostgreSQL version/extensions, connection pool, migrations, invite/reset/MFA/Google decisions, inactivity policy, restore drill |
| Storage | Private objects, signed URLs, access controls, maximum size, egress and backup copy capacity |
| Email | Real delivery to three test recipients, auth verification/reset support, domain verification and bounce handling |
| Claude | Eligible claimed credits, expiry/reset, organization separation, price/model limits, data policy, auto-recharge disabled |

## 4. Capacity model and monthly cost scenarios
All quantities below are planning estimates, not usage observations. Use MiB (1,048,576 bytes) for internal storage calculations; compare actual provider units before deployment. Baseline 1,000 cycles x 2 snapshots x 250 KiB = 488 MiB; 100 attachments x 5 MiB = 500 MiB; combined ~988 MiB before other objects, manifests, revisions or backups. Thus 1 GB free storage is already a risk. Separate object storage and DB; never assume row count predicts disk use. Compress text snapshots losslessly, preserve originals and hashes, deduplicate exact bytes with ACL checks; do not delete history to meet quota. Measure 50 representative sources then extrapolate p50/p95 and actual compressed size. Budget DB separately for claims, indexes, jobs, audit and history; measure pg_database_size and per-table sizes after realistic seed.

| Scenario (illustrative) | Snapshot / attachment assumption | Raw storage estimate |
| --- | --- | --- |
| Small pilot | 200 cycles x 2 x 100 KiB + 20 x 2 MiB | 79 MiB |
| Initial target | 1,000 x 2 x 250 KiB + 100 x 5 MiB | 988 MiB |
| Heavy history | 1,000 x 6 x 500 KiB + 200 x 8 MiB | 4,530 MiB |

Backups and egress add further requirements. Weekly checks of 1,000 URLs imply roughly 4,000 checks per four-week period before redirects/retries; use ETag/Last-Modified and hashes where supported, stagger schedule and throttle per host. Five-minute polling = 288 triggers/day, ~8,640 in a 30-day month; use one bounded scheduler trigger for due work, not a process per record. For 100 tracked deadlines/month, six offsets x three founders x email and Telegram = up to 3,600 external sends plus 1,800 in-app notifications, before preferences/digests/change alerts. Measure peak daily volume and compare provider caps, do not quietly drop reminders. CI minutes and artifact storage also count; avoid excessive scheduled CI as an always-on production worker.

## 5. AI credit model and spending controls
Use the official Claude Platform API key from a dedicated organization/project where feasible. A Max subscription or Claude Code token is not itself an API credential; do not automate consumer sessions or reuse login tokens. Verify actual credits and expiry in Console. Treat available verified credit as C; default C=0 until checked. Proposed usable AI envelope = min(founder-set cap, remaining verified eligible credits minus safety reserve). Reserve at least 20% of starting credit for price changes, retries and reconciliation; no paid overflow. Cost formula: sum(input_tokens x model_input_rate + output_tokens x model_output_rate + cache/read/write/other applicable units) using current price per token; include repair and retry. Do not assume cache discount unless observed. Example only using hypothetical $3/$15 per million input/output: 1,000 requests x 8,000 input + 1,000 x 1,000 output = $39; 300 such requests = $11.70. These are scenario prices, not a current model quote. Store price table version and actual usage; choose cheaper model only after AGI-07 quality evaluation.

Admission transaction reserves worst-case cost before call, checks concurrent reservations and credit period, settles actual usage and holds ambiguous timeouts pending reconciliation. If provider balance unknown, stop new paid-risk calls. Disable auto-recharge and paid fallback; provider caps may lag, so app guard remains necessary. Alert at 50/75/90% of verified envelope; pause at hard cap. Reserve essential extraction and monitoring capacity before optional assistant queries. Use deterministic parse/rules/SQL first, content hashes and versioned cache, bounded tokens and repair. UI displays used/reserved/remaining, estimated vs actual, paused reason and manual fallback. API key lives server side; redact usage logs and do not expose raw prompts. Reconcile provider statements weekly and at billing reset.

## 6. Environments, deployment and operations
Separate repository and secrets from Adulis commerce. Local Docker/Node/PostgreSQL uses synthetic fixtures and fake providers. Staging isolated auth/db/storage with no real founder documents; if free quota only allows limited environments, use local integration plus explicitly approved ephemeral staging, never test on production. Production uses private subdomain, TLS and invite registry. Pin runtime and dependency versions; deploy artifact from approved SHA; take pre-migration backup; use expand/contract changes and rollback-compatible schema. Keep migration role separate from web/worker. Configure health endpoint with minimal public status only, detailed health authenticated. No public debug or secrets.

| Resource signal | Proposed threshold / action |
| --- | --- |
| DB/object/egress quota | 70% warn, 85% throttle optional ingestion, 95% block new data before hard limit; retain read access and essential operations where possible |
| Job lag / failures | Alert on missed heartbeat or p95 enqueue >10 min; bounded retry, dead-letter queue and manual resume |
| AI credit | 50/75/90% warnings; hard stop with manual fallback |
| Backup age | Warn >24h if daily enabled; critical >7 days without independent verified copy |
| Email/bot | Monitor rejected, ambiguous, rate-limited delivery; retry only where safe; show status in website |
| Provider health | Log cold starts, errors, pause events, actual availability; do not assert 24/7 SLA |

Daily automated backup where supported, weekly independently encrypted copy, on-demand before migration. Export database plus object manifest/checksums and objects; store separate recovery key and verify restore on clean environment. Supabase database backups do not include storage object contents; free plan requires independent export strategy. Budget external backup storage and automation explicitly. If no free independent encrypted destination or scheduler meets requirement, record blocker; weekly manual copy is fallback with RPO up to seven days, not equivalent to daily automated backups. No sensitive dumps in Git, public CI artifacts or unencrypted cloud folders.

## 7. Cost register, rollout and go/no-go
| Line item | Target extra monthly cost | Status |
| --- | --- | --- |
| Web + subdomain/TLS | $0 | Pilot candidate; cold-start and terms test |
| DB/auth/storage | $0 | Candidate; capacity and pause risk |
| Worker/scheduler | $0 | Unresolved execution feasibility |
| Email | $0 | Unresolved verified sender and recipients |
| Telegram | $0 | Candidate, actual delivery untested |
| Claude | $0 beyond existing subscription | Unverified credits and billing |
| Backup/CI/monitoring/FX | $0 | Quota, terms, restore and rate-source validation pending |

Phase 0 proof: create provider matrix without purchasing; record limits and terms. Phase 1 isolated pilot: test auth, Node, PostgreSQL, object access, scheduler/worker checkpoint, email/bot and budget guard. Phase 2 realistic load: 1,000 records, representative raw objects, weekly source checks, queue catch-up and recovery drill. Phase 3 review actual cost/usage, account settings, availability and operational runbook. Go only when all P0 gates pass, including zero additional cost configuration and actual delivery/restore. If not, present founder options: reduce scope/cadence with explicit requirement change; use compliant alternative free service; or approve a specific recurring budget. No silent downgrade. No cloud provisioning, account verification, live usage or actual cost measurement has been performed; $0 is a constraint, not a proven outcome.
