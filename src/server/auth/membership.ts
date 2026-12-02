// Founder membership lifecycle: invitations, seats, redemption across the provider boundary, revocation, cleanup.
// Every invariant is enforced by the database (constraints, row locks); these functions only sequence it.
import { randomUUID } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";
import { z } from "zod";
import { recordAudit } from "./audit";
import { ProviderConflictError, type ProviderAdmin } from "./ports";
import { INVITATION_TTL_HOURS } from "./policy";
import { hashToken, newInvitationToken, normalizeEmail, TOKEN_PATTERN } from "./tokens";

export type Issuer = { kind: "operator" } | { kind: "account"; accountId: string };

export const emailSchema = z.email().max(254);
/**
 * Mirrors the provider password policy so users get a clear message before any provider call.
 * OWASP ASVS (adopted by AGI-16): at least 12 characters, long passphrases allowed, no composition rules.
 */
export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Use at most 128 characters.")
  .refine((value) => value.trim().length >= 12, "Use at least 12 characters, not counting surrounding spaces.");

const CLAIM_SECONDS = 300;

export class MembershipError extends Error {
  constructor(
    readonly code:
      | "invalid_email"
      | "already_member"
      | "invitation_pending"
      | "no_seat_available"
      | "issuer_not_member"
      | "not_found"
      | "last_active_founder",
  ) {
    super(code);
    this.name = "MembershipError";
  }
}

async function releaseExpiredReservations(tx: TransactionSql): Promise<void> {
  const expired = await tx<{ id: string }[]>`
    update agi.invitation set revoked_at = now(), revoke_reason = 'expired', claim_id = null, claim_expires_at = null
     where accepted_at is null and revoked_at is null and expires_at <= now()
       and (claim_expires_at is null or claim_expires_at <= now())
    returning id`;
  if (expired.length > 0) {
    await tx`
      update agi.seat_reservation set state = 'available', invitation_id = null, expires_at = null, updated_at = now()
       where state = 'reserved' and invitation_id = any(${expired.map((r) => r.id)}::uuid[])`;
    for (const row of expired) {
      await recordAudit(tx, { actorType: "system", action: "invitation.expired", targetType: "invitation", targetId: row.id, outcome: "success" });
    }
  }
}

/** Reserves a seat and creates a single-use, 48-hour invitation. Returns the raw token exactly once. */
export async function createInvitation(
  sql: Sql,
  input: { email: string; issuer: Issuer; requestId?: string },
): Promise<{ invitationId: string; token: string; expiresAt: Date; seatNo: number }> {
  const parsed = emailSchema.safeParse(normalizeEmail(input.email));
  if (!parsed.success) throw new MembershipError("invalid_email");
  const email = parsed.data;
  const token = newInvitationToken();

  return sql.begin(async (tx) => {
    if (input.issuer.kind === "account") {
      const [issuer] = await tx`
        select a.id from agi.account a join agi.seat_reservation s on s.account_id = a.id and s.state = 'active'
         where a.id = ${input.issuer.accountId} and a.status = 'active' for share of a`;
      if (!issuer) throw new MembershipError("issuer_not_member");
    }
    await releaseExpiredReservations(tx);

    const [member] = await tx`select 1 from agi.account where email = ${email} and status = 'active'`;
    if (member) throw new MembershipError("already_member");
    const [open] = await tx`select 1 from agi.invitation where email = ${email} and accepted_at is null and revoked_at is null`;
    if (open) throw new MembershipError("invitation_pending");

    const [seat] = await tx<{ seat_no: number }[]>`
      select seat_no from agi.seat_reservation where state = 'available'
       order by seat_no limit 1 for update skip locked`;
    if (!seat) throw new MembershipError("no_seat_available");

    const [inv] = await tx<{ id: string; expires_at: Date }[]>`
      insert into agi.invitation (email, token_hash, issuer_kind, invited_by, created_at, expires_at)
      values (${email}, ${hashToken(token)}, ${input.issuer.kind},
              ${input.issuer.kind === "account" ? input.issuer.accountId : null},
              now(), now() + make_interval(hours => ${INVITATION_TTL_HOURS}))
      returning id, expires_at`;
    await tx`
      update agi.seat_reservation set state = 'reserved', invitation_id = ${inv!.id}, expires_at = ${inv!.expires_at}, updated_at = now()
       where seat_no = ${seat.seat_no}`;
    await recordAudit(tx, {
      actorType: input.issuer.kind,
      actorId: input.issuer.kind === "account" ? input.issuer.accountId : null,
      action: "invitation.created",
      targetType: "invitation",
      targetId: inv!.id,
      outcome: "success",
      requestId: input.requestId,
      diff: { seat_no: seat.seat_no },
    });
    return { invitationId: inv!.id, token, expiresAt: inv!.expires_at, seatNo: seat.seat_no };
  });
}

export type InvitationState = { state: "valid"; email: string; expiresAt: Date } | { state: "expired" } | { state: "invalid" };

/** Read-only check used to show the right page state. Unknown, used and revoked tokens are indistinguishable. */
export async function inspectInvitation(sql: Sql, token: string): Promise<InvitationState> {
  if (!TOKEN_PATTERN.test(token)) return { state: "invalid" };
  const [inv] = await sql<{ email: string; expires_at: Date; accepted_at: Date | null; revoked_at: Date | null; revoke_reason: string | null; live: boolean }[]>`
    select email, expires_at, accepted_at, revoked_at, revoke_reason, expires_at > now() as live
      from agi.invitation where token_hash = ${hashToken(token)}`;
  if (!inv || inv.accepted_at) return { state: "invalid" };
  if (inv.revoked_at) return inv.revoke_reason === "expired" ? { state: "expired" } : { state: "invalid" };
  if (!inv.live) return { state: "expired" };
  return { state: "valid", email: inv.email, expiresAt: inv.expires_at };
}

export type RedeemResult =
  | { ok: true; accountId: string; email: string; verificationEmailSent: boolean }
  | { ok: false; reason: "invalid" | "expired" | "in_progress" | "weak_password" | "provider_error" | "conflict"; message?: string };

/**
 * Redeems an invitation. Sequence (recoverable at every step):
 * 1. claim the invitation under a row lock with a short lease (concurrent or replayed redemptions are rejected);
 * 2. create or update the provider user (idempotent; failure releases the claim so the founder can retry);
 * 3. in one transaction, bind the provider subject to a new account, activate the seat, consume the invitation.
 * A provider user without step 3 has no AGI membership and is denied access by every request.
 */
export async function redeemInvitation(
  sql: Sql,
  admin: ProviderAdmin,
  input: { token: string; password: string; requestId?: string },
): Promise<RedeemResult> {
  if (!TOKEN_PATTERN.test(input.token)) return { ok: false, reason: "invalid" };
  const pw = passwordSchema.safeParse(input.password);
  if (!pw.success) return { ok: false, reason: "weak_password", message: pw.error.issues[0]?.message };
  const tokenHash = hashToken(input.token);
  const claimId = randomUUID();

  type Claim = { reason: "invalid" | "expired" | "in_progress" } | { invitationId: string; email: string };
  const claim: Claim = await sql.begin(async (tx): Promise<Claim> => {
    const [inv] = await tx<{ id: string; email: string; live: boolean; accepted_at: Date | null; revoked_at: Date | null; revoke_reason: string | null; claim_active: boolean }[]>`
      select id, email, expires_at > now() as live, accepted_at, revoked_at, revoke_reason,
             coalesce(claim_expires_at > now(), false) as claim_active
        from agi.invitation where token_hash = ${tokenHash} for update`;
    if (!inv || inv.accepted_at) return { reason: "invalid" as const };
    if (inv.revoked_at) return { reason: inv.revoke_reason === "expired" ? ("expired" as const) : ("invalid" as const) };
    if (!inv.live) return { reason: "expired" as const };
    if (inv.claim_active) return { reason: "in_progress" as const };
    const [seat] = await tx`select seat_no from agi.seat_reservation where invitation_id = ${inv.id} and state = 'reserved' for update`;
    if (!seat) return { reason: "invalid" as const };
    await tx`update agi.invitation set claim_id = ${claimId}, claim_expires_at = now() + make_interval(secs => ${CLAIM_SECONDS}) where id = ${inv.id}`;
    return { invitationId: inv.id, email: inv.email };
  });
  if ("reason" in claim) {
    await recordAudit(sql, { actorType: "anonymous", action: "invitation.redeem", targetType: "invitation", outcome: "denied", requestId: input.requestId, diff: { reason: claim.reason } });
    return { ok: false, reason: claim.reason };
  }

  let subject: string;
  const canReuse = async (candidate: string) =>
    (await sql`select 1 from agi.account where auth_subject = ${candidate} and status = 'active'`).length === 0;
  try {
    ({ subject } = await admin.upsertFounderUser(claim.email, input.password, canReuse));
  } catch (error) {
    await sql`update agi.invitation set claim_id = null, claim_expires_at = null where id = ${claim.invitationId} and claim_id = ${claimId}`;
    const conflict = error instanceof ProviderConflictError;
    await recordAudit(sql, { actorType: "system", action: "invitation.redeem.provider", targetType: "invitation", targetId: claim.invitationId, outcome: conflict ? "denied" : "failure", requestId: input.requestId, diff: { reason: conflict ? "identity_bound" : "provider_error" } });
    return { ok: false, reason: conflict ? "conflict" : "provider_error" };
  }

  const committed = await sql
    .begin(async (tx) => {
      const [inv] = await tx<{ claim_id: string | null; accepted_at: Date | null; revoked_at: Date | null; live: boolean }[]>`
        select claim_id, accepted_at, revoked_at, expires_at > now() as live from agi.invitation where id = ${claim.invitationId} for update`;
      if (!inv || inv.claim_id !== claimId || inv.accepted_at || inv.revoked_at || !inv.live) return null;
      const [seat] = await tx<{ seat_no: number }[]>`
        select seat_no from agi.seat_reservation where invitation_id = ${claim.invitationId} and state = 'reserved' for update`;
      if (!seat) return null;
      const [acct] = await tx<{ id: string }[]>`
        insert into agi.account (auth_subject, email, status) values (${subject}, ${claim.email}, 'active') returning id`;
      await tx`
        update agi.seat_reservation set state = 'active', account_id = ${acct!.id}, invitation_id = null, expires_at = null, updated_at = now()
         where seat_no = ${seat.seat_no}`;
      await tx`
        update agi.invitation set accepted_at = now(), accepted_account_id = ${acct!.id}, claim_id = null, claim_expires_at = null
         where id = ${claim.invitationId}`;
      await recordAudit(tx, { actorType: "account", actorId: acct!.id, action: "invitation.redeemed", targetType: "invitation", targetId: claim.invitationId, outcome: "success", requestId: input.requestId, diff: { seat_no: seat.seat_no } });
      return acct!.id;
    })
    .catch(async (error: unknown) => {
      // e.g. unique violation: this provider identity or email is already bound to a live account.
      await sql`update agi.invitation set claim_id = null, claim_expires_at = null where id = ${claim.invitationId} and claim_id = ${claimId}`;
      await recordAudit(sql, { actorType: "system", action: "invitation.redeem.commit", targetType: "invitation", targetId: claim.invitationId, outcome: "failure", requestId: input.requestId, diff: { sqlstate: (error as { code?: string }).code ?? null } });
      return null;
    });
  if (!committed) return { ok: false, reason: "conflict" };

  let verificationEmailSent = true;
  try {
    await admin.sendEmailVerification(claim.email);
  } catch {
    verificationEmailSent = false; // recoverable: the founder can request another email from /verify-email
    await recordAudit(sql, { actorType: "system", action: "email.verification.send", targetType: "account", targetId: committed, outcome: "failure", requestId: input.requestId });
  }
  return { ok: true, accountId: committed, email: claim.email, verificationEmailSent };
}

/** Revokes a founder: seat released, all AGI sessions ended immediately, provider user banned (retried by cleanup). */
export async function revokeAccount(
  sql: Sql,
  admin: ProviderAdmin,
  input: { accountId: string; actor: Issuer; allowLastActiveFounder?: boolean; requestId?: string },
): Promise<{ providerBanned: boolean }> {
  const revoked = await sql.begin(async (tx) => {
    // Lock all seats first so concurrent revocations cannot both pass the last-founder check.
    await tx`select seat_no from agi.seat_reservation order by seat_no for update`;
    const [acct] = await tx<{ id: string; auth_subject: string }[]>`
      select id, auth_subject from agi.account where id = ${input.accountId} and status = 'active' for update`;
    if (!acct) throw new MembershipError("not_found");
    const [{ active } = { active: 0 }] = await tx<{ active: number }[]>`select count(*)::int as active from agi.account where status = 'active'`;
    if (active <= 1 && !input.allowLastActiveFounder) throw new MembershipError("last_active_founder");
    await tx`update agi.account set status = 'revoked', revoked_at = now() where id = ${acct.id}`;
    await tx`update agi.seat_reservation set state = 'available', account_id = null, updated_at = now() where account_id = ${acct.id}`;
    await tx`update agi.session_activity set ended_at = now(), end_reason = 'revoked' where account_id = ${acct.id} and ended_at is null`;
    await recordAudit(tx, {
      actorType: input.actor.kind,
      actorId: input.actor.kind === "account" ? input.actor.accountId : null,
      action: "account.revoked",
      targetType: "account",
      targetId: acct.id,
      outcome: "success",
      requestId: input.requestId,
    });
    return acct;
  });
  try {
    await admin.banUser(revoked.auth_subject);
    return { providerBanned: true };
  } catch {
    await recordAudit(sql, { actorType: "system", action: "provider.ban", targetType: "account", targetId: revoked.id, outcome: "failure", requestId: input.requestId });
    return { providerBanned: false };
  }
}

/** Releases expired reservations and re-applies provider bans for revoked accounts. Safe to run repeatedly. */
export async function cleanupMembership(sql: Sql, admin: ProviderAdmin): Promise<{ bansFailed: number }> {
  await sql.begin((tx) => releaseExpiredReservations(tx));
  await sql`delete from agi.rate_limit where window_start < now() - interval '1 day'`;
  const revoked = await sql<{ id: string; auth_subject: string }[]>`
    select id, auth_subject from agi.account a where status = 'revoked'
       and not exists (select 1 from agi.account b where b.auth_subject = a.auth_subject and b.status = 'active')`;
  let bansFailed = 0;
  for (const r of revoked) {
    try {
      await admin.banUser(r.auth_subject);
    } catch {
      bansFailed++;
    }
  }
  return { bansFailed };
}
