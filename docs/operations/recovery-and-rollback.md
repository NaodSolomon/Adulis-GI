# Recovery and rollback procedures (Release 1.0 candidate)

**Status:** verified **locally** with synthetic data in AGI-L1-008 (`tests/rc/release-candidate.test.ts`). The hosted backup workflow, the hosted RTO and the RPO are **not yet verified**; see the [provisioning checklist](provisioning-checklist.md), items 12–14.

**Rules for every procedure:**
- Use the operator's machine or the backup CI job, never a founder's browser.
- Never paste credentials into chat, issues or logs.
- Backups hold private data: encrypt them (age, D-20) before they leave the machine, and never commit them.

## 1. What is backed up

| Data | Where it lives | How it is backed up |
|---|---|---|
| All AGI records, history, audit, membership | PostgreSQL schema `agi` (+ Drizzle migration journal) | `pg_dump --format=custom` of the database |
| Private source attachments | Storage bucket `agi-attachments` (private) | Object mirror: every `available` attachment copied under its SHA-256 with `manifest.json`, checked against `agi.attachment.sha256` (`src/server/storage/mirror.ts`) |
| Founder sign-in identities | Supabase Auth (provider) | Provider-managed; AGI's `agi.account` is the authority for membership. A lost provider identity is re-created by a new invitation, not restored from backup |
| Secrets | Hosting secret store | Not backed up by AGI; rotate instead (section 6) |

## 2. Database backup

1. `pg_dump --format=custom --file agi-<UTC timestamp>.dump --dbname "$DATABASE_MIGRATION_URL"` (client major version ≥ server, so 17+).
2. Encrypt it with the founders' age public key, upload it write-only to the backup bucket (D-20), and delete the plaintext.
3. Record the dump size and the time it took.

**Local measurement** (1,000 masters, 1,498 cycles, 39 tables, 21 MB database): 1.37 MB dump in 0.39 s.

## 3. Database restore (into a NEW database, never over the live one)

1. Create an empty database, for example `agi_restore_<date>`.
2. Run `pg_restore --exit-on-error --dbname <new database URL> <dump>`.
3. **Verify** before switching, in this order:
   1. Row counts and content fingerprints per table (`count(*)` and `md5(string_agg(row::text order by row::text))`) match the source or the last recorded fingerprints. The release-candidate test does exactly this for all 39 tables. Per-founder note and watchlist counts are compared with each founder set in turn, because of FORCE RLS.
   2. `pnpm db:migrate` against the restored database applies **nothing** new. If it applies migrations, the dump is older than the code: stop and decide.
   3. Grant `agi_runtime` to the web LOGIN role if needed. A smoke check as the runtime role: lists work, and `DELETE` on records is refused (`42501`).
4. Point `DATABASE_URL` (web) and `DATABASE_MIGRATION_URL` (operator) at the restored database and redeploy.
5. Run `pnpm operator status`, sign in as a founder, and spot-check recent records.

**Local measurement:** restore of the 1.37 MB dump took 1.1 s; fingerprints were identical, and re-running the migrations was a no-op.

## 4. Object backup and restore

- **Backup:** `backupObjects(sql, store, dir)` reads each available attachment, refuses any hash mismatch, and writes `<sha256>` files plus `manifest.json`. Encrypt the directory before upload.
- **Restore:** `restoreObjects(store, dir)` re-verifies every file's hash, then uploads only objects **missing** from storage. It never overwrites an existing object and is idempotent.
- **Order:** restore the database first (it holds the expected hashes), then the objects.

**Local measurement:** 5 synthetic files deleted from the private bucket were restored in about 0.1 s. Downloads through the app worked again, and the bytes matched the recorded hashes.

**Not yet automated:** a CI job that runs the mirror together with the encrypted upload (D-20, provisioning item 13).

## 5. Application rollback

- **Code:** redeploy the previous successful build from the hosting dashboard (Netlify "publish deploy"), then revert the offending change on `main` through a pull request. Never force-push or rewrite `main`.
- **Migrations are additive** (0000–0004 only add objects or columns). The policy is to **fix forward**: old code ignores new columns, so rolling back the code doesn't need a down-migration.
  - Never run a destructive down-migration on production.
  - If a migration corrupted data, restore the pre-deploy backup into a new database (section 3) and switch to it.
- **Before every production migration:** take a fresh backup (section 2) and record its fingerprint.

## 6. Security incidents

| Situation | Action |
|---|---|
| A founder device or account is compromised | `pnpm operator revoke <email>`: database revocation is immediate (D-29; verified locally: the API returns 401 and pages redirect). Re-invite after recovery |
| A secret key leaks | Rotate the Supabase secret key and the database passwords in the provider dashboards, update the hosting secret store and redeploy. Run Gitleaks over the history, and if the leak is in Git, treat the old value as public forever |
| A private file was shared by mistake | Remove the attachment in AGI (this deletes the stored object). Download links expire within 60 s (D-23), and residual exposure is accepted |
| Lost data | Restore into a new database (section 3) and objects (section 4); compare with the audit trail |

## 7. Recovery objectives

| Objective | Target | Local evidence | Hosted |
|---|---|---|---|
| RPO | 24 h (D-23, best-effort daily backup) | Not measurable locally | **Unverified** |
| RTO | To be measured | Database restore 1.1 s and objects 0.1 s for the synthetic capacity dataset, excluding human steps and deploy | **Unverified** (provisioning item 14) |
