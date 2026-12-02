# Level 1 infrastructure feasibility (AGI-L0-002)

Status: **proposed, for founder decision.** 2 December 2026. Scope: Release 1.0 (the manual intelligence library), evaluated against Level 0–1 requirements only.

**This is a feasibility assessment, not a deployment.** No provider account, resource, credential or payment method was created or used. Evidence: [provider register](provider-register-L0-002.md) and [local prototype](../../prototypes/l0-002-feasibility/README.md).

## 1. Candidate architectures

| | **A. Recommended primary** | **B. Recommended fallback** | C. Managed-auth variant | D. Edge variant |
|---|---|---|---|---|
| Web | Netlify Free (serverless Node) | Render Free (`next start`) | Netlify Free | Cloudflare Workers Free + OpenNext |
| Database | Supabase Free Postgres (Frankfurt) | Neon Free Postgres (Frankfurt) | Neon Free | Neon Free via Hyperdrive |
| Authentication | Supabase Auth (managed) + app-owned seats, invitations and session limits | Better Auth (library in the app, tables in Neon) | WorkOS AuthKit | Supabase Auth or Better Auth |
| Files | Supabase Storage (≤1 GB), overflow to B2 | Backblaze B2 | Backblaze B2 | B2 or R2 |
| Auth email | Supabase custom SMTP → dedicated Gmail account | Better Auth sender → dedicated Gmail SMTP | WorkOS shared domain, or Resend (domain) | as A/B |
| Backups | GitHub Actions daily → age-encrypted → Backblaze B2 | Same; plus Neon 6 h instant restore | Same | Same |

### Comparison matrix

Ratings: ● good, ◐ acceptable with mitigations, ○ weak or blocking.

| Criterion | A (Netlify + Supabase) | B (Render + Neon + Better Auth) | C (WorkOS) | D (Cloudflare) |
|---|---|---|---|---|
| Initial launch complexity | ● One data platform (DB, auth, storage); official Next.js SSR SDK | ◐ Auth flows, TOTP gate and email wiring are built in-app | ◐ Two vendors plus email provider | ○ Adapter, Hyperdrive and CPU budget all unproven |
| Monthly incremental cost | ● $0, no card expected | ● $0, no card | ○ $0 usage, but **production requires billing information** | ◐ $0; R2 likely needs a card |
| Security | ● Managed password, MFA and reset (ADR-03); RLS available | ◐ Vetted library (scrypt), but AGI patches and operates auth | ● Managed; US-hosted data (U) | ◐ |
| Next.js compatibility | ● App Router fully supported (D) | ● Plain Node server, no adapter | ● | ◐ Next 16 supported; SSR CPU limit unmeasured |
| PostgreSQL compatibility | ● Postgres 17; pooler over IPv4; direct is IPv6-only | ● Postgres 14–19; direct and pooled | ● | ◐ via Hyperdrive |
| Authentication requirements | ◐ Session timeouts not native on Free, so app-enforced; 48 h invites app-owned | ◐ Absolute cap, invites and MFA gate app-built | ● Most native; session settings on free U | depends |
| MFA | ● TOTP free; app enforces `aal2` | ◐ TOTP plugin; app enforces enrollment | ● "Required" mode | depends |
| Private storage | ◐ 1 GB, 50 MB/file, private buckets | ● 10 GB B2 | ● | ◐ |
| Email | ◐ Gmail SMTP compromise (no domain) | ◐ Same | ◐ Shared domain, deliverability not guaranteed | ◐ |
| Backup reliability | ◐ No free provider backups; daily CI job best-effort; detection required | ● Same job **plus** Neon 6 h instant restore | ◐ | ◐ |
| Operational maintenance | ● Lowest | ◐ Auth library upgrades; slow cold start | ◐ | ○ |
| Availability behaviour | ◐ **Project pauses after 7 days without database activity**; Netlify pauses all sites if credits run out | ◐ **~1 min cold start** after 15 min idle; Neon 90-day inactivity clause (U) | ◐ | ◐ |
| Vendor lock-in | ◐ Supabase Auth user export (U); Postgres portable; storage S3-like | ● Everything in plain Postgres and S3 | ○ Hash export only via support | ◐ |
| Scalability | ◐ 500 MB DB / 1 GB files, then paid or migrate | ● 1 GB DB / 10 GB files | ● | ◐ |

## 2. Recommendation

**Primary: Architecture A (Netlify Free + Supabase Free (Postgres, Auth, Storage) + Gmail SMTP + GitHub Actions backups to Backblaze B2).**

Why it's the primary:
- It meets the Level 1 requirements at $0 with the fewest moving parts.
- It keeps authentication **managed** (ADR-03, AGI-16 §3: never hand-roll password crypto).
- It provides free TOTP MFA.
- Supabase's terms explicitly allow "internal business purposes".
- Netlify avoids Render's one-minute cold start on almost every founder session.

The app-side work Supabase leaves (seat registry, invitation table, session limits, MFA gate) is work AGI-16 already requires, or is small. The local prototype demonstrated the core pieces (P3, P4).

**Fallback: Architecture B (Render Free + Neon Free + Better Auth + Backblaze B2 + Gmail SMTP).** Use it if a Supabase or Netlify blocker appears during live verification (for example, pausing despite daily backups, IPv4 `pg_dump` problems, or a card requirement). Its trade-off is accepting a self-run auth library, which needs an ADR-03 amendment, and slow cold starts.

**C (WorkOS)** is viable only if the founders authorize a payment method on file. **D** is not recommended for Release 1.0.

### Can every requirement be met at $0?

Yes, with these **minimum compromises**, none of which weakens an approved requirement silently:

| # | Conflict | Minimum compromise | Founder decision |
|---|---|---|---|
| 1 | Reliable auth email needs a sending domain; no terms-compliant free commercial domain exists | Dedicated AGI Gmail account with 2-Step Verification and an SMTP app password (deliverable, DMARC-aligned; Google discourages app passwords). **Or** approve buying a domain (a small annual fee, which breaks the strict $0 target) and use Resend free | **Yes** (F-1) |
| 2 | Supabase Free lacks native session timeouts | App enforces 30 min idle / 12 h absolute in its own session-activity table, checked in the Next.js proxy and server. Revocation via admin sign-out | No (engineering) |
| 3 | Supabase invitation links shouldn't exceed 24 h | App-owned invitation table (hashed token, 48 h, single use); provider link generated only at redemption | No (engineering) |
| 4 | No free provider backups; GitHub schedules are best-effort | Daily CI backup, plus failure notification, backup-age check and manual trigger. Measured RPO may exceed 24 h if a run is dropped and nobody notices; detection makes that visible | **Yes** (F-4: accept best-effort scheduling with detection) |
| 5 | Supabase project pauses after 7 days without database activity | The daily backup job reads the database (assumed to count as activity; **must be live verified**) | Acknowledge |
| 6 | Signed download URLs can outlive revocation (C23) | ≤60 s signed URLs issued per request after authorization, residual exposure documented. Or authenticated streaming for files under the function response limit | **Yes** (F-5) |
| 7 | No SLA from any free provider | State it; no 24/7 claim | Acknowledge |

## 3. Level 1 operating cost estimate

| Item | Expected monthly cost | Basis | Hard stop? |
|---|---|---|---|
| Netlify Free | $0 | 300 credits/month hard cap. Estimated use: ≤10 production deploys (150 credits) + compute (~18k invocations × 0.2 s × 1 GB ≈ 1 GB-hour ≈ 10 credits) + bandwidth (rate U) | Yes: sites pause, no charge |
| Supabase Free | $0 | 500 MB DB, 1 GB storage, 5 GB egress, 50k MAU | Free plan has no overage billing (U, verify at signup) |
| Backblaze B2 | $0 | ≤10 GB stored (estimate ~2–3 GB, see §4) | Daily caps to configure (U) |
| Gmail SMTP | $0 | <100 emails/month vs ~500/day limit | n/a |
| GitHub Actions | $0 | Public repository, standard runners (V) | n/a |
| **Total incremental** | **$0** | No payment method required by any primary component (U for Supabase and Netlify until signup) | |
| Optional: domain | Small annual fee | Only if F-1 chooses a domain | — |

## 4. Free-tier capacity estimate (1,000 opportunity masters + associated intelligence)

**Measured locally (P5):** 1,000 masters, 2,000 cycles, 10,000 evidence rows (~1 KB excerpts), 2,000 directory entities, 3,000 notes and 20,000 audit events used **21.3 MiB of tables and indexes** (29.6 MiB including PostgreSQL's empty-database baseline).

| Scenario | Assumption | Database estimate | vs Supabase 500 MB | vs Neon 1 GB |
|---|---|---|---|---|
| Launch | Measured × 3 for the real schema (revisions, claims, history, auth tables, more indexes) | ~65–90 MiB | ~15–18% | ~7–9% |
| Growth | 5× launch volume | ~330–450 MiB | **66–90%: warn at 70%** | ~35–45% |

**Files (Level 1 has founder uploads only, no source snapshots):**

| Scenario | Files | Supabase Storage (1 GB) | B2 (10 GB) |
|---|---|---|---|
| Launch | 100 × 5 MiB ≈ 500 MiB | ~49% | — |
| Growth | 200–300 × 5 MiB ≈ 1–1.5 GiB | **Exceeds.** Move files to B2 (storage adapter) at 70% | ~10–15% |

**Backups (B2):** about 35 daily DB dumps plus 12 monthly, plus a mirror of files. Estimated ~2–3 GB, well within 10 GB.
- **Dump size:** the local dump was 2.2 MiB but compresses unrealistically well. Assume ~10–30 MB per real compressed dump.

**Latency:** warm local list/search p95 was under 1 ms (P6). That is not representative of hosted latency, which ADR-09 says to measure in L1-008. The dominant hosted factors will be function cold start and the Ethiopia-to-Frankfurt round trip.

## 5. Authentication feasibility (Architecture A)

| Requirement (D-15 / AGI-16) | How A meets it | Status |
|---|---|---|
| Invitation-only; public signup disabled | Supabase "allow new users to sign up" off. Accounts created only through server-side admin API after invite redemption | D; admin create with signups off U |
| 48 h single-use invitations | App `invitation` table: SHA-256 token digest, `expires_at = now() + 48 h`, atomic consume-once update | **L** (P4) |
| ≤3 active/pending founders | App `seat_reservation`: three fixed rows, `FOR UPDATE SKIP LOCKED`, expired pending reclaimed | **L** (P3) |
| Equal permissions, server-side authorization | Server-side `authorize()` and owner predicates. Supabase session verified server-side (`getUser`/claims), never client-only | D (design) |
| Email verification and password recovery | Supabase Auth flows over custom SMTP (Gmail) | D; delivery U |
| TOTP MFA mandatory before launch | Supabase TOTP (free). Proxy/server gate: any session below `aal2` is sent to enrollment or challenge before any protected route | D |
| 30 min idle / 12 h absolute | App `session_activity` keyed by the Supabase session id. Checked in proxy and server; on breach, admin sign-out of that session | D (design); U until built |
| Revocation | Seat state revoked, then provider sign-out of all sessions and user ban. Every request checks active membership in the app registry. Short JWT lifetime (≤10 min proposed) bounds token residue | D; ban-on-session effect U |
| Separate migration / runtime roles; append-only audit | Postgres roles and grants | **L** (P2) |

**Assessment:** feasible at $0. The provider limits (no native session timeouts on Free, ≤24 h link guidance) are absorbed by app-owned tables that AGI-16 already requires. **Live verification needed:** admin user creation with signups disabled, SMTP delivery to three addresses, TOTP enrollment and `aal2` enforcement, ban/sign-out effect on refresh tokens, and pause behaviour.

## 6. Backup and recovery design (resolves K06)

A **backup-only scheduled job**, not the Level 2 general job queue or notification scheduler.

```text
GitHub Actions (cron "17 2 * * *" UTC, plus manual workflow_dispatch; environment "backup", main only)
  └─ pg_dump -Fc (read-only backup role, via Supabase session pooler, IPv4)
       └─ age encrypt to the founders' PUBLIC key (the private key is never in GitHub)
            └─ upload to Backblaze B2 bucket "agi-backups" with a write-only application key
                 (no list/delete capability; Object Lock + lifecycle retention)
  └─ storage mirror: copy new Supabase Storage objects → age-encrypt → B2 (separate prefix)
  └─ write manifest: timestamp, sizes, SHA-256, schema version (no data) → B2
  └─ logs print only sizes and hashes (logs are public)
```

| Requirement | Design | Evidence |
|---|---|---|
| Daily DB backup | Scheduled workflow at an off-peak minute; manual trigger for catch-up | GitHub docs (D). Not built |
| Independent object backup | Files copied to B2, a different provider from Supabase | D |
| Encryption | age X25519 public-key encryption in CI. Private identity held offline by founders in two separate places | **L** (P7c) |
| Restricted access | Read-only DB role (`pg_read_all_data`); B2 write-only key; secrets in a GitHub environment limited to `main`; no artifacts; no data in logs | **L** (P7a role) / D |
| Retention | 35 daily + 12 monthly (proposed), enforced by B2 lifecycle; Object Lock governance mode for 35 days | D (B2) |
| Restore procedure | New Supabase (or Neon) project → recreate roles → decrypt with offline identity → `pg_restore` → verify per-table counts and hashes → restore files → repoint env vars → smoke test | **L** (P7b: hash-identical restore, grants preserved) |
| RPO 24 h | Met when daily runs succeed. Drops and delays are possible, so add failure email (GitHub notifies on scheduled-run failure), an in-app "last backup age" warning above 26 h (L1), and a manual trigger | D; **best-effort** (F-4) |
| RTO 4 h | Local restore of the proof dataset took <1 s. Hosted drill required in L0-005 (provisioning ~30 min, transfer and restore minutes at this size) | L (local only) |
| 60-day schedule auto-disable | Ongoing commits keep the repo active. The backup-age warning detects a disabled schedule. A monthly restore drill commit records evidence | D |
| Never public | No artifacts, encrypted before upload, decryption key not in GitHub, `pull_request_target` never used, fork workflows get no secrets | D |

Architecture B adds Neon's 6 h instant restore for operator mistakes. Architecture A has no provider-side history on Free, which is why the daily job matters more there.

## 7. Provider provisioning checklist (founder actions; nothing has been done)

Each step needs separate founder authorization. **Never put credentials in repository files or chat.** Enter them directly into the provider dashboard or GitHub secrets.

1. **Account custody:** create one dedicated AGI operations Google account (founder-owned, 2-Step Verification with an authenticator app, recovery codes stored offline). Use it as the owner identity for providers and as the SMTP sender. Add the other founders as members wherever the provider supports it.
2. **Supabase:** create an organization and a Free project in an EU region (Frankfurt). Confirm no card is requested. Disable new-user signups, enable TOTP MFA, set JWT expiry ≤10 min, configure custom SMTP (step 4). Record the plan screenshot (redacted) in private operations notes.
3. **Netlify:** Free team. Confirm no card. Connect the GitHub repository with the least repository access. Production builds from `main` only. Disable deploy previews for fork PRs. Environment variables are set in Netlify, never in the repo.
4. **Gmail SMTP:** in the AGI Google account, create an app password named for Supabase. Paste it only into Supabase's SMTP settings. Send test invite and reset emails to three founder-approved addresses.
5. **Backblaze B2:** account (no card), private bucket `agi-backups` with Object Lock and lifecycle rules, daily caps at free limits, write-only application key restricted to that bucket.
6. **Backup keys:** founders generate an age identity **offline**. Store the private identity in two separate offline places. Put only the public recipient into GitHub.
7. **GitHub:** environment `backup` (deployment branches: `main`) with secrets `BACKUP_DATABASE_URL` (read-only role, session pooler), `B2_KEY_ID`, `B2_APP_KEY`, `AGE_RECIPIENT`. Apply the recommended ruleset (§9).
8. **Live verification (separate authorization):** a disposable Supabase dev project plus synthetic data to confirm the U items above, especially the IPv4 `pg_dump` via pooler, pausing, SMTP delivery, MFA enforcement and the backup round trip.

## 8. Proposed AGI-L0-003 implementation boundary

| In scope | Out of scope |
|---|---|
| Supabase Auth integration via `@supabase/ssr`: server-side session verification in proxy, server components and route handlers | Application shell, navigation, design system (L0-004) |
| App-owned tables per approved S01/S02 subset: `account`, `seat_reservation`, `invitation`, `session_activity`, `audit_event` (append-only grants), with Drizzle migrations | Any business tables (L1-001+) |
| Operator-only bootstrap CLI issuing the first single-use invitation (no public route) | File upload/download (L1-005) |
| Invitation redemption, email verification, password reset, mandatory TOTP enrollment (`aal2` gate) | Backup workflow and restore drill (L0-005) |
| 30 min idle / 12 h absolute enforcement; revocation (seat release, sign-out, ban); step-up re-authentication for account changes | Production deployment, real founder accounts (L1-009) |
| Default-deny route policy with an inventory test that fails CI for unclassified routes; generic auth errors; rate limits | Notifications, AI, jobs |
| Tests: unit; integration on disposable PostgreSQL (prototype pattern) in CI; three-seat and concurrent invitation races; revoked/expired/fourth-seat denial | — |

**Prerequisites for L0-003:**
- Founder approval of Architecture A (or B).
- Approval of the S01/S02 subset.
- A **Supabase development project** for auth integration tests (Supabase's local stack needs Docker, which isn't running on this workstation).
- Decision F-1 (email).

## 9. GitHub branch protection recommendation (not applied)

A repository **ruleset** on the default branch:

| Setting | Recommendation |
|---|---|
| Pull request | Required before merging. Required approvals: 1 if another founder reviews; otherwise 0 with required checks (founder choice) |
| Status checks | Require `verify` (CI) to pass; require branches up to date |
| History | Block force pushes and branch deletion; optional linear history |
| Bypass | Repository admin only, for documented emergencies |
| Actions settings | Enable "require actions pinned to a full-length commit SHA". Keep the default token read-only. Require approval for workflows from outside contributors |
| Security | Keep secret scanning and push protection on (already enabled); enable Dependabot security updates |
