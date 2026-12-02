# Provider feasibility register: Levels 0–1 (AGI-L0-002)

Prepared 2 December 2026 under AGI-L0-002. It supersedes the provider findings in the original [provider-register.md](provider-register.md) **for Level 0–1 decisions only**. The original stays unchanged as the Phase 0 record.

## How to read this register

- **Evidence method:** official provider documentation, pricing, terms and GitHub docs were read on **2026-12-02** by AI-assisted research agents. No account was created and nothing was purchased or provisioned. Some quotes came from tool-generated page summaries. **Re-read each cited clause on the live page before it becomes binding.**
- **Verification status codes:**
  - **D:** documented by the provider.
  - **L:** locally demonstrated, in the [feasibility prototype](../../prototypes/l0-002-feasibility/README.md).
  - **V:** live verified on a real account. *No item is V yet.*
  - **U:** unverified assumption.
  - **B:** blocked.
- Free tiers change without notice and carry **no SLA**. "Commercial OK" means no restriction was found in the pages read. It is not legal advice.

## A. Website hosting (Next.js 16 App Router, Node runtime)

| Provider / plan | Free allowance | Commercial use | Card | Idle / cold start | Next.js support | Verdict | Status |
|---|---|---|---|---|---|---|---|
| **Netlify Free** | 300 credits/month, **hard cap**. Production deploy = 15 credits; compute = 10 credits per GB-hour | No restriction found; self-serve agreement not read (U) | Not required for Free (inferred from FAQ, U) | Serverless functions; no whole-site sleep | "fully supports the Next.js App Router"; Route Handlers full support; adapter supports ≥13.5 (Next 16 not named, U) | **Primary** | D / U |
| **Render Free web service** | 750 instance-hours/month, 512 MB, 5 GB bandwidth, 500 build minutes | Docs: "Do not use them for production applications" (suitability statement, not a terms prohibition) | No card per docs (U) | Spins down after 15 min idle; **~1 min to wake**; may restart at any time | Long-lived `next start` Node server; default Node 24.22.1 | **Fallback** | D |
| Cloudflare Workers Free + `@opennextjs/cloudflare` | 100k requests/day, **10 ms CPU per request**, 128 MB | U | U | None (isolates) | Next 16 supported; Postgres via Hyperdrive. **Conflicting size limits** (64 MiB vs 3 MiB) between official pages | Conditional: SSR CPU budget unmeasured | D / U |
| Vercel Hobby | 1M invocations, 4 CPU-hours | **Excluded:** "only use … for your personal or non-commercial use" | No | Serverless | Full | Excluded | D |
| AWS Amplify Basic | $0 plan; pauses at allowance | Not restricted | Not at signup for most | Serverless | Next ≥15.5.15 | Conditional: free AWS account closes after 6 months unless upgraded | D / U |
| Koyeb Free | 0.1 vCPU, 512 MB | "should not be used for production" | U | Sleeps after 1 h | Container | Conditional: no longer on pricing page | D / U |
| Railway | $1 credit/month | — | No | Sleeps 5–10 min | Container | Conditional: $1 unlikely to last a month | D |
| Fly.io, Google Cloud Run, Firebase App Hosting | — | — | **Card / billing account required** | — | — | Excluded | D |
| Azure Static Web Apps / App Service F1, Deno Deploy, Oracle Always Free | — | Personal / not for production / sunset April 2027 / idle reclaim | — | — | — | Excluded | D |

Sources: <https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/>, <https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/>, <https://render.com/docs/free>, <https://render.com/pricing>, <https://render.com/docs/node-version>, <https://developers.cloudflare.com/workers/platform/limits/>, <https://opennext.js.org/cloudflare>, <https://vercel.com/legal/terms>, <https://aws.amazon.com/amplify/pricing/>, <https://aws.amazon.com/free/>, <https://www.koyeb.com/docs/reference/instances>, <https://docs.railway.com/reference/pricing/plans>, <https://docs.fly.io/about/pricing>, <https://docs.cloud.google.com/free/docs/free-cloud-features>, <https://firebase.google.com/docs/app-hosting/costs>, <https://learn.microsoft.com/en-us/azure/static-web-apps/plans>, <https://deno.com/deploy/pricing>, <https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm>.

## B. PostgreSQL

| Provider / plan | Storage | Compute / inactivity | Free backups | Pooling / connectivity | Card | Verdict | Status |
|---|---|---|---|---|---|---|---|
| **Supabase Free** | 500 MB; 2 active projects; 5 GB egress | Shared; **paused after 1 week of inactivity** (warning email first; restorable within 1 year) | **None** (daily backups are Pro+); docs advise free projects to export regularly | Supavisor pooler (session 5432 / transaction 6543) over IPv4. **Direct connections IPv6-only** without the paid add-on | U (not required per general signup) | **Primary** (bundled with Auth and Storage) | D |
| **Neon Free** | 1 GB per project, 100 projects | 100 CU-hours/project; compute suspends after 5 min idle, wakes on query; project not paused. **90-day inactive deletion clause** (scope ambiguous: Azure notice) | No scheduled backups; **6 h instant restore** (1 GB history); 1 manual snapshot | PgBouncer pooler + direct host; `pg_dump` via direct | No | **Fallback** database | D / U |
| Prisma Postgres Free | 2 GB, 50 DBs, 200k operations/month | Queries stop at quota; spend fixed at $0 | "It has no backups" | 500 pooled / 45 direct | No | Conditional: region and Drizzle operation count unverified | D / U |
| Aiven free | 1 GB, 20 connections | May power off when inactive | Backups listed (retention U) | No pooling | No | Conditional: **no region choice** | D / U |
| Nile | 1 GB | Never pauses | None ("coming soon") | U | U | Conditional | D |
| Render Free Postgres | 1 GB | — | None | — | — | **Excluded:** expires 30 days after creation | D |
| Koyeb Postgres | 1 GB | **5 compute-hours/month** | — | — | — | Excluded | D |
| Cloud SQL, CockroachDB, Xata cloud, Tembo | — | Trials, card, not PostgreSQL, or shut down | — | — | — | Excluded | D |

Drizzle ORM documents supported drivers for Supabase (postgres-js; disable prepared statements in transaction pool mode) and Neon (neon-http, neon-serverless, node-postgres, postgres-js). **L:** Drizzle 0.45.4 migrations, postgres.js 4.2.0, role separation, row locking, `pg_dump`/`pg_restore` were proven against local PostgreSQL 18.1 (prototype P1–P7). This is not a hosted proof.

Sources: <https://supabase.com/pricing>, <https://supabase.com/docs/guides/platform/backups>, <https://supabase.com/docs/guides/platform/free-project-pausing>, <https://supabase.com/docs/guides/database/connecting-to-postgres>, <https://supabase.com/terms>, <https://neon.com/pricing>, <https://neon.com/docs/introduction/plans>, <https://neon.com/docs/introduction/regions>, <https://neon.com/docs/connect/connection-pooling>, <https://orm.drizzle.team/docs/connect-supabase>, <https://orm.drizzle.team/docs/connect-neon>, <https://www.prisma.io/pricing?view=full>, <https://aiven.io/docs/products/postgresql/concepts/pg-free-tier>, <https://render.com/docs/free>, <https://www.koyeb.com/docs/databases>.

## C. Authentication

Requirements (D-15): invitation-only with signup disabled, 48 h single-use invitations, ≤3 founders, server-side verification, email verification and reset, **TOTP MFA mandatory before Level 1 launch**, 30 min idle and 12 h absolute sessions, revocation.

| Option | Free limit | Invite-only | 48 h single-use invite | TOTP MFA (free) | 30 min idle + 12 h absolute (free) | Revocation | Email | Card | Verdict | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| **Supabase Auth Free** | 50k MAU | Signups can be disabled. Admin invite with signups off: U | Not native (one OTP expiry for all links; >24 h "strongly discouraged"). **App-owned invite table** | **Yes**, free; app enforces `aal2` | **Pro only.** App enforces | Admin sign-out / user ban; existing-session effect of ban U | Custom SMTP on Free (30/h default) | U | **Primary** (managed, per ADR-03) | D / U |
| WorkOS AuthKit | 1M MAU | Yes (signup disabled) | `expires_in_days`=2; revocable; single-use implied (U) | Yes, "Required" mode | Configurable; free availability U | Revoke-session API | Sends from `workos-mail.com` by default (deliverability not guaranteed) | **Production requires billing information on file** | Conditional: needs a payment method (not authorized); US data hosting (U) | D / U |
| Better Auth (MIT library, in-app) | Unlimited (self-run) | `disableSignUp` | App builds it | TOTP plugin; app builds the "must enroll" gate | Idle via `expiresIn`; app builds the absolute cap | `banUser`, `revokeUserSessions` | Own sender | No | **Fallback** (needs ADR-03 amendment: not a managed service) | D |
| Kinde Free | 10,500 MAU | Self-signup can be disabled | App builds it | Yes | Inactivity timeout yes; absolute U | Sessions API | Custom provider | No | Credible alternative; lightly researched | D / U |
| Clerk Hobby | 50k | Yes | Yes | **No (Pro)** | **No** (fixed 7 days) | Yes | — | No | Excluded | D |
| Auth0 Free | 25k MAU | — | U | **Pro MFA not available** | U | — | — | No | Excluded | D |
| Firebase + Identity Platform, Neon Auth, Auth.js | — | — | — | Identity Platform upgrade / "coming soon" / do-it-yourself | No idle / U / DIY | — | — | — | Excluded | D |

Sources: <https://supabase.com/docs/guides/auth/sessions>, <https://supabase.com/docs/guides/auth/auth-mfa/totp>, <https://supabase.com/docs/guides/auth/auth-email-passwordless>, <https://supabase.com/docs/guides/auth/general-configuration>, <https://supabase.com/docs/guides/auth/auth-smtp>, <https://workos.com/pricing>, <https://workos.com/docs/authkit/environments>, <https://workos.com/docs/user-management/sessions>, <https://workos.com/docs/user-management/mfa>, <https://workos.com/docs/reference/authkit/invitation>, <https://workos.com/docs/email>, <https://www.better-auth.com/docs/plugins/2fa>, <https://www.better-auth.com/docs/concepts/session-management>, <https://www.better-auth.com/docs/plugins/admin>, <https://kinde.com/pricing/>, <https://docs.kinde.com/authenticate/manage-authentication/session-management/>, <https://clerk.com/docs/guides/secure/session-options>, <https://auth0.com/pricing>, <https://firebase.google.com/docs/auth/web/totp-mfa>, <https://neon.com/docs/auth/roadmap>.

## D. Private object storage

| Provider / plan | Free | Card | Privacy / access | Verdict | Status |
|---|---|---|---|---|---|
| **Supabase Storage Free** | 1 GB, 50 MB/file, 5 GB egress; pauses with the project | U | Buckets private by default; signed URLs with caller-set expiry | **Primary for application files** (until 70% of 1 GB) | D |
| **Backblaze B2** | First 10 GB free; free egress up to 3× stored | **No** ("No credit card required") | S3-compatible; Object Lock; lifecycle rules; daily usage caps (U today); private by default and presigned maximum lifetime U | **Primary for independent backups.** Overflow target for files | D / U |
| Cloudflare R2 | 10 GB-month, free egress | Checkout flow required (card likely, U) | Private by default; presigned 1 s–7 d | Conditional: likely payment method | D / U |
| Tigris | 5 GB | U | — | Possible secondary | U |
| Google Cloud Storage, AWS S3, Storj | — | Billing account / 6-month account / $5 minimum | — | Excluded | D |

Sources: <https://supabase.com/docs/guides/storage/buckets/fundamentals>, <https://www.backblaze.com/cloud-storage/pricing>, <https://www.backblaze.com/sign-up/cloud-storage>, <https://www.backblaze.com/docs/cloud-storage-object-lock>, <https://developers.cloudflare.com/r2/pricing/>, <https://developers.cloudflare.com/r2/get-started/>, <https://developers.cloudflare.com/r2/api/s3/presigned-urls/>.

## E. Authentication email (fewer than 100 per month, 3 recipients)

| Option | Free | Domain needed | Notes | Verdict | Status |
|---|---|---|---|---|---|
| **Dedicated Gmail account + SMTP app password** | ~500/day | No: genuine gmail.com mail, so DMARC aligns | Requires 2-Step Verification. Google: "App passwords aren't recommended". Consumer-account terms for business mail U | **Primary without a domain** (compromise, needs founder approval) | D / U |
| Resend Free | 3,000/month, 100/day, SMTP | **Yes.** `resend.dev` only reaches your own address | Best option **once a domain exists** | Preferred if a domain is approved | D |
| Brevo Free | 300/day, SMTP | No, but gmail.com From addresses are rewritten (U) | Account approval before sending | Secondary without domain | D / U |
| Mailjet Free | 200/day | No (single sender) | Gmail sender fails DMARC alignment; Mailjet advises against | Weak | D |
| WorkOS default mail | — | No | Only with WorkOS (payment method) | n/a | D |
| SMTP2GO, MailerSend, Mailgun sandbox, SES sandbox, Postmark, Supabase built-in | — | — | Business domain / card / testing-only / AWS account / 100 per month / team-only, 2 per hour | Excluded or tight | D |

DMARC (live DNS lookup 2026-12-02): `_dmarc.gmail.com` `p=none; sp=quarantine`. Sending "From: …@gmail.com" through a third-party relay fails alignment. **No terms-compliant free domain for commercial use was found** (EU.org targets those who can't afford fees; is-a.dev targets personal developer sites).

Sources: <https://support.google.com/mail/answer/22839>, <https://support.google.com/accounts/answer/185833>, <https://support.google.com/a/answer/81126>, <https://resend.com/pricing>, <https://resend.com/docs/knowledge-base/403-error-resend-dev-domain>, <https://www.mailjet.com/pricing/>, <https://www.brevo.com/free-smtp-server/>, <https://nic.eu.org/>.

## F. GitHub (public repository)

| Item | Finding | Status |
|---|---|---|
| Actions cost | Standard GitHub-hosted runners are free in public repositories | D, **V** (CI run 46863974674 ran at no charge) |
| Job limits | 6 h per job; 20 concurrent jobs (Free) | D |
| Scheduled workflows | Minimum interval 5 min; default branch only; **may be delayed or dropped** under load (avoid minute :00); **auto-disabled after 60 days without repository activity** | D |
| Logs and artifacts | **Any logged-in GitHub user can read logs and download artifacts** of a public repository; artifact retention 1–90 days | D |
| Secrets | Not passed to fork-triggered workflows; masking "not guaranteed"; 48 KB limit; avoid structured secrets | D |
| Environments | Available for public repositories on Free, including required reviewers | D |
| Branch protection and rulesets | Available for public repositories on GitHub Free; required PR reviews and status checks; force pushes blocked on protected branches | D |
| Current repository settings (read via API) | `main` unprotected, no rulesets; default `GITHUB_TOKEN` read-only; Actions allow all actions, SHA pinning not required; secret scanning and push protection **enabled**; Dependabot security updates disabled | **V** (read-only) |

Sources: <https://docs.github.com/en/billing/concepts/product-billing/github-actions>, <https://docs.github.com/en/actions/reference/limits>, <https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows>, <https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows>, <https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs>, <https://docs.github.com/en/actions/reference/security/secrets>, <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>.
