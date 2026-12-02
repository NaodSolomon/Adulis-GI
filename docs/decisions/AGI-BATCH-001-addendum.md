# AGI-BATCH-001: batch authorization addendum

Recorded 2 December 2026 from the founder's AGI-BATCH-001 instruction. It adds to, and does not alter, [AGI-21](../work-orders/AGI-21_Master_Work_Order_Register.md), [CLAUDE.md](../../CLAUDE.md) and the [decision log](decision-log.md). The original specifications and earlier reports stay unchanged.

## 1. What changes for this batch only

- **Sequential execution without per-order approval** is allowed for this list, in this order:
  1. AGI-L0-004
  2. AGI-L0-005 (local foundation gate)
  3. AGI-L1-001
  4. AGI-L1-002
  5. AGI-L1-003
  6. AGI-L1-004
  7. AGI-L1-005
  8. AGI-L1-006
  9. AGI-L1-007
  10. AGI-L1-008 (local verification)

  Each order must pass its local acceptance gate before the next one starts.
- **Not authorized:** AGI-L1-009, Levels 2–6, and any deployment.
- **Branches:** one per order, each created from the latest verified predecessor (`work/agi-l0-004` from the integrated `main`, then each subsequent branch from the previous one). History is never reset or rewritten.
- **Integration:**
  - AGI-L0-003 may be pushed, PR'd and merged into `main` (normal merge commit) once all three CI jobs pass.
  - AGI-L0-004 to AGI-L1-008 stay **unmerged**. One consolidated **draft** PR from the latest verified branch is allowed, and may be updated with verified checkpoints.
  - The draft PR is never merged.
  - A partially implemented or failing checkpoint is never published.
- **Local-first:** hosted-provider prerequisites don't block ordinary local development. Hosted verification is **deferred, not removed**.

## 2. What doesn't change

- Security, privacy, authorization, data-integrity and verification requirements (AGI-16, AGI-17).
- No real confidential business data until the production release gates pass.
- No provider accounts, purchases, billing, deployment, force pushes, ruleset or visibility changes.
- The public-repository pre-push gate (CLAUDE.md §3) applies to every push.

## 3. Stop conditions

Progression stops if any of these occurs:
- an auth or authorization regression;
- exposure of confidential information;
- data loss or migration corruption;
- an unresolved critical or high defect;
- a database invariant that can't be preserved;
- a mandatory test failure that can't be resolved;
- conflicting repository changes;
- a permission denial;
- a need for provisioning or spending;
- an unresolved material architectural decision;
- exhausted resources.

Before stopping, the current safe state is recorded in [AGI-BATCH-001-STATUS.md](../reports/AGI-BATCH-001-STATUS.md).

## 4. Founder decisions recorded with this batch

| Item | Decision |
|---|---|
| AGI-L0-003 | Provisionally accepted (local implementation) |
| D-24–D-27, D-29, D-30 | Approved within documented scope |
| D-28 | Approved, **conditional on hosted trusted-proxy and rate-limit verification** |
| D-31 | Approval conditional on consistency with the security specification. **Amended:** the original composition rule (upper, lower and digit) conflicted with OWASP ASVS, which AGI-16 adopts and which requires no composition rules. The policy is now ≥12 characters, ≤128, passphrases allowed (app and local Supabase config). Recorded as D-31a |
