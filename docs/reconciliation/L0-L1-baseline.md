# Level 0–1 implementation baseline (AGI-L0-001)

Status: prepared under AGI-L0-001 (2 December 2026). Founder decisions of 2 December 2026 are recorded in §9. Remaining items stay proposed.

This is a targeted overlay for Levels 0 and 1 only. It doesn't repeat the Phase 0 cross-document audit ([audit.md](audit.md), [conflicts.md](conflicts.md)) and it doesn't change any original document. Where it cites a conflict ID (C01–C30) or schema delta (S01–S34), see the Phase 0 package.

## 1. Precedence (as applied in this work order)

1. **Explicit founder decisions** and **security, privacy, authorization and data-integrity obligations.** These can't be weakened to speed up launch.
2. **[AGI-21 Master Work Order Register](../work-orders/AGI-21_Master_Work_Order_Register.md):** sequencing and release-boundary authority (launch-first). It replaces the AGI-19/AGI-20 "all Level 2 MVP" gate.
3. **The individual work order** being executed (here: [AGI-L0-001](../work-orders/orders/AGI-L0-001.md)).
4. **Approved ADRs.** *None is approved yet:* every entry in [ADR-register.md](../decisions/ADR-register.md) is proposed or open.
5. **Candidate reconciliation addendum** ([baseline.md](baseline.md)). It overrides conflicting engineering defaults only after founder approval.
6. **AGI-01–20 original specifications:** long-term product requirements.

Archival and not authorized: [Codex-phase-0.md](../work-orders/Codex-phase-0.md), [WO-00B.md](../work-orders/WO-00B.md), [Phase0-README.md](../archive/Phase0-README.md). Content from WO-00B is reused only where AGI-L0-002 adopts it.

> AGI-21 labels itself "Version 2.0 candidate". **The founder approved it as the authoritative sequencing document on 2 December 2026 (D-14).**

## 2. Level 0 — Secure foundation (mandatory before any real data)

| Order | Mandatory outcome | Key dependencies |
|---|---|---|
| L0-001 | Repository bootstrap, precedence, CLAUDE.md, tracker, minimal Next.js/TS/pnpm scaffold, CI, env example | None (this order) |
| L0-002 | Compare $0 host / PostgreSQL / auth / storage options with dated official evidence; local disposable DB + migration proof; provider decision | L0-001; ADR-06; C22, C26–C29; INF-01…INF-10 |
| L0-003 | Managed auth, invitation-only founders, atomic three-seat limit, equal permissions, recovery, MFA, session revocation, protected routes, audit events | L0-002 provider choice; **S01, S02** approved; ADR-03 policy (MFA, 48h invite, 30 min idle / 12 h absolute session); **auth email delivery (C27, INF-04)** |
| L0-004 | Responsive English shell, light/dark, protected navigation, accessibility, error/empty states; future destinations hidden or marked unavailable | L0-003; ADR-12 tokens; WCAG 2.2 AA target |
| L0-005 | Isolated environments, TLS, backup/restore procedure, dependency and secret checks, audit permissions, smoke tests, readiness report | L0-004; ADR-11; S33 (backup manifest) |

## 3. Level 1 — Manual intelligence library (Release 1.0)

| Order | Mandatory outcome | Key dependencies |
|---|---|---|
| L1-001 | Core schema: master/cycle, organizations, categories, investors, startups, reports, evidence, notes, applications, company profile; stable IDs, constraints, migrations | Level 0 gate; AGI-05 base + approved subset of S03, S04, S09, **S10 (typed dates)**, S12, S22–S30 as needed; nullable unknowns |
| L1-002 | Quick capture (title/source + optional category/deadline), full editable profile, all 20 categories, global coverage, canonical cycle linkage | L1-001; AGI-03 taxonomy |
| L1-003 | Investor and organization directories (manual) | L1-002; S25, S26 |
| L1-004 | Startup and funding-report directories (manual); one economic event per transaction | L1-003; S27–S30 |
| L1-005 | Source URL/text, verification state, dated claims, **private attachments**, personal/shared notes, version history; **no URL fetching** | L1-004; storage provider (L0-002); SEC-04 upload controls; C23 revocable download; C26 quota |
| L1-006 | Filters, directory search, bookmarks, manual eligibility/priority/verification | L1-005; S34 (search projection with private-note isolation) |
| L1-007 | **Monthly Gregorian** calendar, deadline list, urgency, internal deadlines, manual status/assignee, explicit submission record, counts | L1-006; S10, S22, S23; MET-01 metric oracle (baseline §4) |
| L1-008 | Security, regression, 1,000 masters + cycles, three users, backup + file restoration, rollback | L1-007; ADR-09, ADR-11 |
| L1-009 | Runbook, production configuration, invited accounts, launch only after explicit authorization | L1-008; verified $0 plan |

## 4. Intentionally deferred (not Level 0–1)

Per AGI-21, these approved features are **not launch blockers**. They remain long-term requirements:

- Bulk/CSV import (L2-001); weekly/yearly views and Ethiopian calendar conversion (L2-002).
- Durable jobs/outbox, scheduler, reminders, in-app inbox, email and Telegram notifications (L2-003, L2-004).
- Full application workflow (tasks, checklists, awards) beyond the basic L1-007 record (L2-005).
- Global search, saved searches, comparison, bulk edit, duplicate suggestions (L2-006).
- Any AI: Claude adapter, budget guard, URL fetching/parsing, extraction, ingestion queue (L3); eligibility engine, scoring, investor matching, forecasts, assistant (L4).
- Market statistics, analytics, CRM, application intelligence, reports (L5); monitoring, discovery, alerts, interactive Telegram (L6).

The AGI-02 P0 requirements are therefore spread across Levels 1–6. **This is an explicit founder sequencing decision, not a silent omission** (baseline.md §1). The `phase` column in [traceability.csv](../traceability.csv) still uses the old AGI-19 phases 1–9. Remapping it to AGI-21 levels is recommended as a documentation task (see §7, K05).

## 5. Security requirements that apply to Levels 0–1

| Source | Applies from | Requirement (summary) |
|---|---|---|
| AGI-16 §3, SEC-01, SEC-06 | L0-003 | Operator-only bootstrap invite (hashed token, 48h proposed); atomic ≤3 active/pending seats with locked registry; no public signup; managed password crypto only; generic auth errors; rate limits; HttpOnly/Secure/SameSite cookies; per-request active-membership check; revocation invalidates sessions |
| AGI-16 §4, SEC-02 | L0-003 onward | `authorize(actor, action, resource)` in services; owner predicates before pagination/aggregation/search; every route declares a policy (unclassified routes fail CI); separate migration and runtime DB roles |
| AGI-16 §5 | L0-001 (baseline) → L0-004/005 (full) | CSP, frame-ancestors, nosniff, Referrer-Policy, HSTS on production TLS, CSRF/origin checks on mutations, no-store on private responses, no private data in static builds. *L0-001 sets baseline headers only (no script CSP, no HSTS).* |
| AGI-16 §5, SEC-04 | L1-005 | Uploads: quarantine, type sniffing, size caps, generated object keys, checksum, forced download for active content, protected streaming preferred (C23) |
| AGI-16 §7, SEC-08 | L0-003 / L0-005 / L1-008 | Append-only audit via runtime grants; 30-day trash minimum; encrypted backups with a separate key; isolated restore drill; RPO 24h / RTO 4h proposed |
| AGI-16 §1, SEC-07 | All | Secrets never in repository, browser, logs or backups; secret and dependency scanning |
| AGI-16 SEC-03, SEC-05 | **Not before L3** | SSRF and prompt-injection controls. L1 performs no URL fetching and no AI calls |
| ADR-16 | Before first real data (L1-009) | Provider data location, retention terms and applicable Ethiopian obligations reviewed; incident contact assigned |

## 6. Infrastructure dependencies (Levels 0–1)

Web runtime (Node, not edge-only), PostgreSQL, managed auth **with working email for invite/verify/reset**, private object storage (L1-005), TLS subdomain, and independent encrypted backup. All are unprovisioned and unverified. Release blockers already recorded in [provider-register.md](../operations/provider-register.md): INF-04 auth mail, INF-05 storage quota, INF-09 independent backup. INF-02 (worker/scheduler) and INF-06/07 (notification channels) are **no longer Level 1 blockers** under AGI-21, except as noted in K06.

## 7. Conflicts specific to the launch-first sequence

| ID | Conflict | Proposed resolution | Needs founder decision? |
|---|---|---|---|
| K01 | AGI-19/20 define release as the full Level 2 MVP; AGI-21 makes Level 1 the first release | AGI-21 governs sequencing (stated in AGI-21). Originals stay as long-term requirements | Formal approval of AGI-21 |
| K02 | AGI-15/20 repository layout (`apps/web`, `apps/worker`, `packages/*` pnpm workspace) vs "minimal scaffold" | Single package now (AGI-15 allows "physical folders may start together"). Split into a workspace when the worker arrives (L2-003) or when boundaries need enforcement | Yes (D-05) |
| K03 | AGI-17 lists Playwright browser tests on every PR; L0-001 only asks for unit + smoke | Vitest + HTTP smoke now; Playwright added with the first interactive UI (L0-004) | Yes (D-06) |
| K04 | AGI-19 WO-01A includes Docker PostgreSQL; AGI-21 L0-001 excludes database work | Follow AGI-21: local disposable PostgreSQL belongs to L0-002 | No (register is explicit) |
| K05 | `traceability.csv` phases follow AGI-19 (1–9), not AGI-21 levels | Add a level mapping in a later documentation task; don't edit the original CSV in place | Yes (when to do it) |
| K06 | Daily automated backups (ADR-11, AGI-16 §7) need a scheduler, but durable jobs/scheduler arrive only in L2-003 | L0-002/L0-005 must name the L1 backup mechanism: provider-native, an approved free scheduled runner, or manual weekly with an **explicit 7-day RPO exception** | **Yes, before L1-009** |
| K07 | L0-003 needs identity/seat/audit tables, while AGI-21 places the "core schema" in L1-001 | Identity/audit tables legitimately belong to L0-003. S01/S02 must be approved before that migration | Approve S01/S02 |
| K08 | Auth email (invite/verify/reset) is needed at L0-003, but email is otherwise grouped with notifications (L2-004) | Treat auth email as an L0-002/L0-003 dependency (C27/INF-04). Notification email stays deferred | Covered by L0-002 |
| K09 | MFA, invite expiry and session lifetimes are proposed defaults (ADR-03) but are needed to implement L0-003 | Decide before L0-003 starts | **Yes, before L0-003** |
| K10 | ADR-14 proposes protected main, work-order branches and PRs; the repository is unborn and public | Initial commit made locally on `main` (unborn exception). No push, PR or branch protection until the repository is private and the founder authorizes the first push. Later orders use `work/agi-…` branches | Yes (first push) |
| K11 | Local workstation runs Node 22 (maintenance LTS, end-of-life 2027-04-30), before the likely Level 1 launch | Pin Node 26 LTS for CI and development (D-01) | Yes (D-01) |

## 8. Database scope statement

AGI-L0-001 creates **no database, schema, migration or business table.** The S01–S34 delta ledger is still a candidate. Before each migration-bearing order (L0-003, L1-001…L1-007), the founder approves only the subset that order needs. The full future schema isn't migrated ahead of need.

## 9. Founder decisions of 2 December 2026

| Item | Decision | Effect |
|---|---|---|
| K01 | AGI-21 approved (D-14) | Resolved |
| K02, K03, K11 | D-05, D-06, D-01 approved (D-01 conditional on Node 26 verification) | Resolved |
| K09 | Authentication defaults approved (D-15): 48-hour single-use invitations, 30-minute idle timeout, 12-hour maximum session, TOTP MFA mandatory before Level 1 launch | Resolved. Provider fit assessed in AGI-L0-002 |
| K10 | Repository stays public (D-13). First push authorized. Later orders integrate via work-order branch, PR and passing CI | Resolved |
| K06 | Founder asked AGI-L0-002 to design a lightweight backup-only scheduler for Level 1 (not the general job queue) | **Proposed resolution D-20**: GitHub Actions daily encrypted backup to B2, best-effort schedule with detection (founder decision F-4) |
| K05, K07 | Unchanged | Still open |

## 10. AGI-L0-002 findings affecting Levels 0–1 (2 December 2026)

| Item | Finding | Status |
|---|---|---|
| K08 auth email | No terms-compliant free commercial domain exists. Without a domain, a dedicated Gmail account with SMTP app password is the only deliverable $0 option | Founder decision F-1 |
| Session limits | Supabase Free lacks native idle/absolute session timeouts, so D-15 is met by an app-owned session-activity table (D-19) | Proposed |
| Invitations | Provider links shouldn't exceed 24 h, so 48 h single-use invitations are app-owned (D-19) | Proposed |
| C23 file revocation | Serverless request/response limits favour direct-to-storage uploads and ≤60 s signed downloads with documented residual exposure | Founder decision F-5 |
| Public CI logs | GitHub Actions logs and artifacts in this public repository are readable by any signed-in GitHub user. Backups must never be artifacts and logs must stay data-free | Binding constraint (D-13, D-20) |
| Capacity | Synthetic 1,000-master dataset = 21.3 MiB of tables; launch estimate 65–90 MiB vs 500 MB (Supabase) | Measured locally |

Details: [infrastructure feasibility](../operations/infrastructure-feasibility.md), [provider register](../operations/provider-register-L0-002.md).
