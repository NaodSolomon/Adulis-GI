# Provider feasibility and cost register — WO-00B inputs

Public documentation rechecked 30 November 2026; not account-level evidence. Published plan limits may change. All candidate providers below are unprovisioned and unverified for this project. Existing Claude subscription is a sunk/existing cost, not a new AGI charge. Target incremental monthly expense $0; no auto-upgrade, no paid trial that converts, no payment credentials or domain purchase without specific approval.

| ID / service | Public finding / risk | Proof required | Result |
|---|---|---|---|
| INF-01 Web / Render Free | Inactivity after 15 min can spin down web service; local filesystem ephemeral; no always-on guarantee. | Account/region/business-use terms, TLS subdomain, cold/warm access and restart; no sensitive disk persistence. | Conditional candidate |
| INF-02 Worker / scheduler | Render free compute is not a dedicated worker offer; Cloudflare Workers Free Cron CPU limit documented as 10 ms. A trigger is not proof Node OCR/parsing or reliable work completes. | Bounded runner on compliant free runtime, synthetic jobs across offline period, 20 MB file and queue replay; no artificial keepalive; measure CPU/wall/memory. | Release blocker |
| INF-03 DB / Supabase Free | Free storage/database quotas and inactive-project pause; default backups not included. | Plan screenshot, DB quota units, pg extensions, connection pool, runtime grants, seat/job locking, 1k masters/cycles and indexes, pause/recovery. | Conditional |
| INF-04 Auth / Supabase Auth | Default SMTP restricted to organization-team addresses; documented default auth mail rate 2/hour, no production guarantee. | Custom compliant SMTP/send hook or alternate auth; actual verify/reset to three approved test accounts, invite gate, MFA/Google as approved. Do not grant infrastructure privileges merely to receive mail. | Release blocker |
| INF-05 Object storage / Supabase or alternative | 1 GB listed free quota; initial raw model is ~988 MiB, before overhead/backups. | Measure provider units, 50 representative source types, 20 MB upload, private streaming, checksum, deletion/revocation, egress; capacity + headroom. | Release blocker |
| INF-06 Notification mail / Resend | Free allowance documented 3,000/month and 100/day; sending requires appropriate verified sender/domain. Free hosting subdomain not necessarily controllable DNS. | Confirm existing authorized sender or free equivalent; send to three test recipients and verify rate/expiry/bounce; reserve auth capacity and peak load. | Release blocker |
| INF-07 Telegram Bot API | Notification-only, bot private chat binding; delivery and rate limits untested. | Approved bot token server-side, one-time binding, three chats, rebind/revoke, failure/ambiguity; no interactive actions. | Conditional |
| INF-08 Claude Platform | Eligible plans include separate monthly API credits; actual plan eligibility, expiry and billing settings not seen. | Console screenshot redacted, credit claim, no auto-recharge/paid overage, verified pricing and data policy; synthetic low-cost test only within confirmed credits after authorization. | Release blocker |
| INF-09 Independent backup | Supabase free automatic backups not included; database backup excludes storage bytes. | Scheduled logical DB dump + object manifest/files, encrypted independent storage, recovery key custody, clean restore and measured RPO/RTO. | Release blocker |
| INF-10 CI/monitor/FX | GitHub Actions free quota and commercial terms, logs retention, no separate FX provider selected. | Measure CI minutes/artifact and rates; authorized FX source with date/direction, ETB/USD coverage, no invented values; no persistent use of CI as unsupported worker. | Open |

## Recalculated capacity scenarios (planning only)

MiB = 1,048,576 bytes. 1 GB decimal ≈953.674 MiB, 1 GiB=1,024 MiB. Compare with actual provider metering, not marketing units alone.

| Scenario | Source snapshots MiB | Attachments MiB | Raw total MiB | Interpretation |
|---|---:|---:|---:|---|
| Pilot: 200 ×2×100 KiB; 20×2 MiB | 39.0625 | 40 | 79.0625 | Before other files, backup, DB |
| Target: 1000×2×250 KiB; 100×5 MiB | 488.28125 | 500 | 988.28125 | Exceeds decimal 1GB by ~34.61 MiB; ~35.72 MiB below 1GiB, insufficient headroom |
| Heavy: 1000×6×500 KiB; 200×8 MiB | 2929.6875 | 1600 | 4529.6875 | Far above 1GB; original rounded 4,530 correct |

If the app stops new writes at 95% quota, initial target exceeds either 1 GB or 1 GiB threshold. Deduplicate identical immutable bytes and losslessly compress where permitted, but never discard evidence silently. Model is illustrative; storage needs depend on source size and history. DB size measured separately (claims/indexes/jobs/audit). 1,000 weekly monitored sources ≈4,000 fetches in four weeks; five-minute scheduler = 288 ticks/day, 8,640 in 30 days. Stagger and bound work. For 100 tracked deadlines/month, 6 offsets × 3 founders = up to 1,800 sends per channel; combined 3,600 email+Telegram, plus 1,800 in-app, before changes/digests/auth; daily bursts may exceed 100 email quota even when monthly fits. Measure actual distribution and maintain auth headroom, not silently drop required alerts.

AI cost scenario only, not current model pricing: 1,000 × (8k input at $3/million + 1k output at $15/million) = $39; 300 = $11.70, excludes retry/repair/vision/cache. Actual model price, tokens and credit availability required. Use per-period verified envelope, reserve worst case atomically; hold ambiguity until reconciled. If no eligible credit, zero AI network calls, fake/manual operation only. Do not interpret $100 subscription as a reusable API token.

## Source register (public documentation)

- Render Free and pricing: https://render.com/docs/free ; https://render.com/pricing
- Cloudflare Workers limits and cron: https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Supabase pricing, backup and mail: https://supabase.com/pricing ; https://supabase.com/docs/guides/platform/backups ; https://supabase.com/docs/guides/auth/auth-smtp ; https://supabase.com/docs/guides/auth/rate-limits
- Resend allowance and sender: https://resend.com/pricing ; https://resend.com/guides/email/custom-domain-email-without-mailbox
- Claude credits and billing: https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers ; https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage
- Telegram reference (candidate, not live-tested): https://core.telegram.org/bots/api

## Decision criteria

PASS only on account-specific evidence, permitted terms, hard cost stops, measured workloads, actual test delivery and restore. BLOCKED if missing account/credentials or free capability. FAIL if documented or measured capability inadequate. Alternative architecture must satisfy AGI-15 module/security contracts and ADR; no policy evasion, unnecessary provider admin access or use of personal laptop as production always-on host. If any mandatory service remains blocked, local-only development may proceed with separate founder authorization; complete P0 production release cannot. Explicit exception or scope/budget revision must be approved and traceable. All proposed target costs $0; actual spend unknown, not measured.
