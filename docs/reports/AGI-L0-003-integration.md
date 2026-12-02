# AGI-L0-003 integration addendum (AGI-BATCH-001)

This supplements [AGI-L0-003.md](AGI-L0-003.md), which is preserved unchanged.

| Item | Result |
|---|---|
| Pre-integration review | Independent security review of auth, schema, grants and CI: **no critical or high findings** |
| Fixes applied before merge | (1) No write to a provider user bound to a live account; re-onboarding clears old MFA factors. (2) Provider email must match the account email. (3) Redemption commit re-checks expiry. (4) Reset/verification emails sent after the response (no timing oracle). (5) Production requires `TRUSTED_CLIENT_IP_HEADER`. (6) Cleanup prunes rate-limit windows. (7) Password policy aligned to OWASP ASVS (D-31a) |
| Accepted / documented (low) | Bearer invitation tokens (D-24); runtime grants for future founder invite/revoke UI; GET `/auth/confirm` login-CSRF with no impact (MFA gate); unsalted identifier hashes in audit/rate-limit keys |
| Dependency advisory | One **moderate** advisory (GHSA-67mh-4wv8-2f99) in esbuild ≤0.24.2 via `drizzle-kit → @esbuild-kit/core-utils`. Dev-only; the affected feature (esbuild dev server) isn't used; below the CI `high` threshold. Accepted, revisit when drizzle-kit drops `@esbuild-kit` |
| Pre-push gate | Gitleaks over all refs: no leaks; checksums 20/20; originals unchanged; noreply identity only |
| PR | **#2** <https://github.com/NaodSolomon/Adulis-GI/pull/2> |
| PR CI | Run **46883596444** on `7b9bd1f`: `verify` (unit 70, smoke 20, audit), `db-integration` (34), `supabase-integration` (18). All success, **Node v26.14.0** |
| Merge | Normal merge commit **`9bdce7a23fa7c924eaff9426c5fbf1a3f0972565`** (no approvals required by repository settings; none fabricated; no bypass) |
| Post-merge CI | Run **46884146832** on `main`: all three jobs success |
