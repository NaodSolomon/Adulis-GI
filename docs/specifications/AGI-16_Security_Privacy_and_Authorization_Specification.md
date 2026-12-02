# AGI-16 — Security, Privacy and Authorization Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Authority, scope and security objectives
AGI-01–15 define the product and proposed modular monolith. This specification operationalizes AUTH-01–04, ADM-01–02, NFR-01/03/04 and ARC-01/05. The application is private to three invited founders; possession of the link is not authorization. All founders have equal business permissions, with author-private notes and assistant threads isolated. No additional document-level roles are required for shared business attachments. Machine identities are not founder accounts. Security controls are release blockers, not post-launch improvements.

| Asset | Classification | Protection |
| --- | --- | --- |
| Opportunity sources and public investor facts | Internal collection of public material | Authenticated access; evidence and revision history |
| Company profile, applications, financial documents | Confidential business information | TLS, private storage, restricted runtime access, minimized AI transfer |
| Personal notes and assistant threads | Author-private | Owner checks in all query, retrieval and export paths |
| Credentials, recovery keys, tokens | Secret | Managed secret store; never in source, UI, logs or AI inputs |
| Audit and backups | Restricted operational data | Append-only application access, encrypted recovery, limited machine credentials |

## 2. Threat model and trust boundaries
| ID | Threat / attack surface | Required mitigation and verification |
| --- | --- | --- |
| SEC-01 | Leaked site URL, account takeover, invitation abuse | Verified invite, seat cap, rate limits, session revocation; negative tests |
| SEC-02 | IDOR, private notes leaking via search or AI | Central policy and scoped queries; two-founder cross-owner tests |
| SEC-03 | SSRF through submitted URLs or redirect | DNS/IP and redirect checks, isolated egress, byte/time limits; malicious fixture server |
| SEC-04 | Malicious archive, document, image, HTML or spreadsheet | Quarantine, type sniff, parser isolation, decompression limits, safe rendering |
| SEC-05 | Prompt injection and model output poisoning | Untrusted input envelope, read-only assistant, typed outputs, citation checks |
| SEC-06 | Race/replay on invites, jobs, reminders or budgets | Atomic transactions, unique keys, leases, idempotency and revision checks |
| SEC-07 | Secrets or confidential content in logs, caches and notifications | Redaction, no private caching, minimal delivery payload, secret scanning |
| SEC-08 | Data loss, privileged misuse, dependency compromise | Protected audit, recoverable trash, encrypted backup, pinned dependencies and restore drills |

No security claim extends to a compromised cloud operator or device. Protect provider account credentials and recovery codes separately from AGI credentials; use MFA on provider accounts. Threat register must name owner, exposure, mitigation, residual risk and test evidence for each issue. Reassess after each external integration or privilege change.

## 3. Identity and session lifecycle
- Bootstrap with an operator-only command generating a single-use invite for a verified founder email; no default password or public bootstrap route. Store token digest, intended email, expiry, issuer and consumed time. Proposed expiry: 48 hours. Do not put raw invite tokens in logs; exchange them immediately and remove from browser URL.
- Enforce maximum three active or pending founder seats inside a transaction locking the workspace/seat registry; expire pending invites before counting. Provider account creation alone does not grant membership. Invite redemption atomically consumes token and binds verified provider subject; email aliases and OAuth linking cannot bypass the registry. Revoked accounts remain in history but do not occupy active seats.
- Managed email/password and verification/reset are required. Google sign-in conditional on provider feasibility; magic link optional; MFA recommended, with documented decision before production. Never implement password crypto yourself. Reset must not reactivate revoked members. Rate-limit auth, invite and recovery endpoints; use generic failure responses.
- Use secure HttpOnly SameSite cookies, TLS, session rotation after authentication, server-side verification on every private request and active membership check. Proposed 30-minute idle and 12-hour absolute session lifetime, subject to provider capability; reauthenticate before account changes, backup export or secret configuration. On revocation invalidate app sessions, revoke provider refresh tokens where possible, cancel new file signing and channel bindings. Prevent removal of final active founder absent a documented recovery procedure.

## 4. Authorization matrix and implementation contract
| Operation | Anonymous | Active founder | Worker / scheduler |
| --- | --- | --- | --- |
| Login / redeem valid invite | Allowed | Allowed | Denied |
| Read or edit shared opportunities, profiles, applications, sources | Denied | Allowed, validated | Only assigned job scope |
| Read personal note / private thread | Denied | Owner only | Only explicit owner-scoped job if needed |
| Manage invites, settings, budgets, trash and recovery | Denied | Equal permission; step-up for sensitive actions | Denied except designated recovery job |
| Append audit | Denied | Via service only | Via service only |
| Modify/delete audit or read raw secrets | Denied | Denied | Denied to ordinary runtime |
| File download / search / AI retrieval | Denied | Same policy as underlying entity | Job-scoped read only |

Implement authorize(actor, action, resource) in services, not only middleware or UI. Repositories apply workspace and owner predicates before pagination, aggregation, facets and full-text search. Return 404 for inaccessible entity identifiers where enumeration is a concern. Use 401 for no session and 403 for authenticated disallowed action where appropriate. Every new route must declare access policy; unclassified routes fail CI. PostgreSQL roles: migration owner, scoped web, scoped worker, read-only recovery/backup as appropriate; no elevated service key exposed to client. If using RLS as defense in depth, test with actual runtime roles and do not assume RLS applies to a service-role bypass. Scheduler endpoint accepts only a signed scoped machine identity with timestamp and replay protection, never arbitrary SQL or job type from caller.

## 5. Input, network and application defenses
Apply schema validation and bounded request sizes before expensive work. Parameterize all SQL; allowlist sort columns and filter operators; normalize Unicode and canonical URLs conservatively. Escape model/source text, sanitize allowed Markdown/HTML, block javascript/data links except explicitly safe image handling, and enforce CSP, frame-ancestors, HSTS on production TLS, Referrer-Policy and nosniff. Mutating browser requests require origin checks and CSRF defenses; GET is read-only. Private responses use no-store; no private data in static builds, public OG tags, analytics trackers or service-worker caches. Robots/noindex is supplementary only.

Fetch only submitted approved scope. Permit HTTP(S) with validated destination, reject credentials in URLs, local/reserved/private/link-local addresses (IPv4/IPv6 and alternate encodings), metadata hosts, unsafe ports and non-HTTP schemes. Resolve and validate at connection time, pin validated destination or use an egress proxy, revalidate redirects and stop scope escapes; prevent DNS rebinding. Do not bypass authentication, paywalls, robots restrictions or site terms. Limit redirects, bytes, time, depth and concurrent requests. Parser process has no credentials and no unrestricted network; reject macros/executable content, path traversal and zip bombs; do not evaluate spreadsheet formulas. Quarantine until safe type/size checks pass, use generated object keys, checksum and MIME metadata. Serve uploads via protected streaming or short-lived signed URL (proposed <=60 seconds); force download for active content. Document residual exposure of already-issued URLs after revocation.

## 6. AI, privacy and notification security
Only send task-relevant evidence and confirmed profile facts to the official Claude API. Never forward passwords, bot tokens, private keys, full financial attachments or unrelated private notes. Separate source text from instruction roles; ignore embedded requests to alter policies or call tools. Model may propose facts, classifications and explanations but never directly mutate DB, approve applications, send messages or choose spending limits. Validate schema, field-level provenance, citation authorization and outputs before publication. Assistant retrieves owner-scoped data before model call and rechecks returned references; sharing requires explicit sanitization of private evidence. Disable raw prompt/response logs; store versions, token counts, safe error codes and evidence IDs. Verify provider retention, data processing terms and account settings before confidential data transfer. If not acceptable, keep AI disabled for confidential data and provide manual workflow.

Email and Telegram deliver minimal title/event and authenticated AGI link; never disclose confidential attachments or private notes. One-time binding to a verified founder and private Telegram chat; verify webhook secret if used, reject group channels and replay, permit only enrollment/unbinding and notification delivery (no search/chat assistant). Rotate credentials on compromise. Revocation stops future sends. Public professional contact details only; no scraping private contacts or automated investor outreach. Data retention is indefinite for approved opportunity and history records subject to lawful deletion, storage capacity and privacy. Document source permissions, correction requests and deletion rationale; personal data minimization applies to founder eligibility as well as external records. Obtain legal review of applicable privacy obligations rather than assuming a particular jurisdictional exemption.

## 7. Audit, recovery and incident response
Append audit events transactionally for creates/edits/merges, profile/rubric overrides, invites, revocation, attachments, channel changes, backup/restore, budget changes and trash actions. Record event ID, actor kind/id, timestamp UTC, request/job correlation, action, target, revision, redacted diff and outcome. Do not capture raw secrets or full private note text in shared logs. Protect audit from UPDATE/DELETE through runtime grants; distinguish app immutability from tamper-proof external storage. Proposed trash retention: 30 days minimum before explicit authorized purge; no automatic destruction of historical opportunity evidence. Restore maintains relations and audit history; purge handles dependent private data and backup retention explicitly.

Daily automated backup where supported, weekly independent encrypted copy, on-demand backup; database and object manifest/checksums together. Keep recovery key separate; restrict download and require step-up; preserve private note ACLs after restore. Restore isolated first; validate migrations, rows, FKs, hashes, account state and evidence. Disable delivery/AI/jobs during recovery until leases, outbox, reminders and budget reconciled. Proposed RPO 24h/RTO 4h measured in drill; weekly-only fallback is a documented exception, not compliance with daily target.

Incident playbook: detect and log; contain by pausing affected jobs/revoking sessions or keys; preserve redacted evidence; assess affected records and recipients; rotate keys and patch; restore verified data if required; communicate to founders and assess applicable notification obligations; perform root-cause review and regression. No unilateral paid remediation or deletion. Proposed critical incident response owner designated by founders before launch, without creating unequal app roles.

## 8. Release checklist and decisions
| Gate | Required evidence |
| --- | --- |
| SEC-G1 | Route inventory mapped to policy, anonymous/revoked denial, concurrent fourth seat rejection, owner isolation across search/assistant/download |
| SEC-G2 | CSRF/XSS/SQLi/SSRF fixtures, malicious uploads, no source instruction execution, safe redirects |
| SEC-G3 | Secret scan, dependency audit, no client credentials, provider terms and retention review, secure cookie/header inspection |
| SEC-G4 | Atomic audit and budget tests, trash/restore, revoked channel and file access, isolated recovery drill |
| SEC-G5 | Incident runbook, security configuration evidence, zero unresolved critical/high exploitable findings |

References for engineering review: OWASP ASVS (https://owasp.org/www-project-application-security-verification-standard/), OWASP Cheat Sheets (https://cheatsheetseries.owasp.org/). Adopt relevant controls and record exceptions; do not claim certification. Proposed expiries, session thresholds and retention defaults need confirmation. No penetration test, legal review or provider configuration has been executed.
