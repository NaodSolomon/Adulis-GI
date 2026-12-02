# WO-00B — isolated infrastructure and cost feasibility proof

**Status: proposed, not authorized or executed.** Dependencies: founder reviews candidate baseline, schema and ADRs; repository-local WO-00A verifies all file hashes and traceability. Explicit authorization of account actions, synthetic recipient addresses and existing credits. No production data or production deployment. No purchases, paid trials, billing changes, real founder credentials in code, destructive operations or fake keep-alives. Use local mocks where account access is absent and label them NOT PROOF.

## Work scope and evidence

| Case | Procedure | Pass oracle / artifact |
|---|---|---|
| F-01 Terms and cost | Inspect candidate plans, business eligibility, region, account settings; document actual limits/auto-upgrade/credit expiry. | Redacted plan/terms register, zero incremental fee configuration, no purchase. |
| F-02 Runtime | Minimal isolated synthetic web/service health, cold start after inactivity, TLS, restart and private route deny. | Logs and timing, no data on ephemeral disk, no uptime claim from one test. |
| F-03 DB & seats | Isolated Postgres role/locking prototype; concurrent 4 invite attempts, job claim and budget reservation. | Exactly three reservations, fourth rejected, scoped grants and reproducible command/output. |
| F-04 Worker | Schedule bounded real synthetic fetch/parse/AI-fake/notifications; run representative 20 MB approved fixture, batch checkpoint, kill/restart worker; test offline browser. | Durable completion/replay, no duplicate writes, measured CPU/memory/wall, actual schedule and lag; free limits respected. |
| F-05 Capacity | Seed 1,000 masters plus realistic ≥1,000 cycles, measure DB/index bytes; sample 50 representative source files, estimate actual retained history, check provider quota unit/egress. | Query timings, storage report, quota thresholds and headroom; no artificial deletion. |
| F-06 Auth and email | Verify invite/verify/reset and notification delivery to three authorized test addresses, sender domain and rate limit; test expired/replayed/revoked. | Logs redacted, recipient receipts, no provider admin membership workaround, rate capacity proof. |
| F-07 Telegram | Bind three approved private chats once, send synthetic alert, replay binding and revoke. | Receipts, no search/data actions, revoked denied. |
| F-08 Claude | Verify credits and cost settings; test budget concurrency locally, optional tiny live synthetic invocation only if credits and authorization confirmed. | Redacted Console evidence, token/cost receipt, no paid fallback; otherwise BLOCKED not passed. |
| F-09 Recovery | Export isolated DB and synthetic files, encrypted independent backup, restore into clean environment; check FKs/ACL/hash; notifications disabled until reconciled. | Restore log, counts/checksums, measured RTO/RPO capability, independent destination. |
| F-10 Operations | Validate scheduler catch-up, monitoring, CI limits, FX source availability and safe failure at quota. | Measured lag, failed job status, manual fallback; terms and data policy reviewed. |

## Output format

Write `docs/operations/proof-results.md` with case ID, provider/plan/region, date, test SHA, exact commands, expected/actual, evidence location, measured resource consumption, status PASS/FAIL/BLOCKED/NOT RUN, remaining risk and owner. Store screenshots in private redacted evidence only. Update provider register and ADR-06 with explicit reason. Do not include API keys or actual founder documents. Provide estimated monthly incremental cost and measured pilot costs separately. Any required blocked case => production NO-GO. Do not advance to WO-01 without explicit founder approval. Isolated prototype files must be marked throwaway and not become production code without review.
