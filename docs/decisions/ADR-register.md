# Architecture and founder decision register

All decisions here are either confirmed questionnaire constraints, proposed reversible defaults, or open gates. Do not mark approved until a founder explicitly accepts the candidate; provider verification is separate from approval. All founders have equal application permissions; owners below are engineering responsibilities.

| ADR | Decision / recommendation | Alternatives and trade-offs | Status / gate |
|---|---|---|---|
| ADR-01 | Strict TypeScript, Node LTS, pnpm, Next.js App Router, React, modular monolith + separate durable worker. | NestJS separate API adds independent scaling but more deployment/maintenance. Static-only unsafe for private data. Pin compatible exact versions after runtime proof. | Proposed G0 |
| ADR-02 | PostgreSQL + Drizzle, Zod, REST/OpenAPI 3.1, SQL FTS and durable queue/outbox. | Redis/vector DB/warehouse deferred; use measured performance before adding. Relational constraints essential; schema overlay S01–34 review. | Proposed G0 |
| ADR-03 | Managed auth with AGI-owned active seat registry; email/password/reset, conditional Google, optional magic link. Recommend mandatory MFA before real launch; 48h invite, 30min idle/12h absolute session. | Managed auth lowers crypto burden; provider portability/SMTP limits. MFA adds setup effort; provider compatibility must be tested. | Founder policy approval G0/G1 |
| ADR-04 | Private storage adapter, authorized file stream for revocable sensitive downloads; encrypt backups and separate key. | Bearer signed URLs faster but cannot instantly revoke existing links; only with explicit TTL exception. | Proposed G0 |
| ADR-05 | Claude Platform API adapter, default verified credit zero; no auto-recharge, reserve ≥20% starting credit; 50/75/90 warnings. | Fake provider/manual workflows for local; model/API selection based on gold evaluation and actual prices. | $0/Claude approved; controls proposed G0/G3 |
| ADR-06 | Provider selection contingent; Render/Supabase/Cloudflare/Resend candidates not selected. | Compliant free alternatives, reduced pilot with explicit scope change, or founder-approved budget increase. No artificial keep-alive. | Open WO-00B |
| ADR-07 | Retain approved 11 opportunity weights and bands; approve .60 confidence floor, proposed q values, coverage formula, complete-rule gate and override constraints. | Different cutoff changes coverage/precision; compare golden cases, never make unknown eligible. | Proposed G0/G4 |
| ADR-08 | Investor weights 25/20/15/15/15/5/5; separate current/future fit. | Tune with reviewed evidence, not opportunity scoring; avoid invented precision. | Proposed G0/G7 |
| ADR-09 | 1,000 masters plus ≥1,000 cycles and related data, 3 simultaneous founders; warm p95 list/search ≤2s, 50 sources/20 assistant queries and proposed AI gates. | Higher target adds test workload; dataset representativeness and separate cold-start results matter. | Proposed G0/G9 |
| ADR-10 | Scheduler target 5 min poll, 10 min in-app enqueue p95, 2 min fenced leases with heartbeat, two comparable cycles for forecast; date-only reminder policy AGI-09. | Longer interval cheaper but delayed notifications; no SLA guarantee. | Proposed G0/G5 |
| ADR-11 | RPO 24h daily where supported, RTO 4h measured, independent weekly encrypted copy. Trash min 30 days, no automatic purge of history. | Weekly-only backup is explicit 7-day RPO exception, not silent compliance. Retention subject to lawful privacy obligations. | Proposed G0/G8 |
| ADR-12 | Navy/slate/teal, responsive, light/dark, WCAG 2.2 AA target, max four opportunities compare, routes /api/v1. | Reversible design tokens and limits; validate accessibility. | Proposed G0/G6 |
| ADR-13 | MET-01 unified oracle and explicit scope for weekly digest vs monthly/quarterly/yearly views. | Automatic report delivery not in current detailed requirements; ask if needed before adding. | Proposed G0 |
| ADR-14 | Protected main, work-order branches, reviewed PRs, pinned lockfile and exact SHA evidence. | Small team can delegate code review without unequal product permission. | Proposed G0 |
| ADR-15 | Evidence-based company profile; no assumed revenue, traction, IP, registration jurisdiction or founder attributes. | Missing data may lower eligibility confidence, not imply nonexistence. Fill profile through founder-confirmed evidence. | Approved principles; missing facts open G2 |
| ADR-16 | Business/privacy review: document provider data location, retention, contractual terms and applicable Ethiopian obligations, assign incident contact. | Legal analysis not completed; do not transmit confidential source/profile info until approved. | Open G0/G9 |

## Approval form (copy to decision log)

- Approve/revise candidate baseline and schema delta S01–S34: ___
- Approve/revise ADR-01–05, 07–14 proposed engineering defaults: ___
- Monthly/yearly automatically delivered reports in MVP or on-demand views only: ___
- Confirm whether MFA mandatory and any exceptions: ___
- Authorize WO-00B isolated proof with $0 incremental cost; permitted account actions and test recipients: ___
- If infrastructure proof fails: choose local development only / explicit reduced pilot / alternative free providers / separately approve budget: ___
- Founder approval identity and date, exact revision/hash: ___

WO-00B and local Phase 1 are separate authorizations. No blanket production deployment or billing authorization.
