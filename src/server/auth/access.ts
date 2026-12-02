// Per-request access evaluation: provider identity + AGI membership + AGI session policy.
// A provider session alone never grants access.
import type { Sql } from "postgres";
import { recordAudit } from "./audit";
import { ProviderUnavailableError, type SessionProvider } from "./ports";
import {
  decideAccess,
  SESSION_TOUCH_INTERVAL_MS,
  type AccessDecision,
  type MembershipRecord,
  type Requirement,
  type SessionRecord,
  type VerifiedIdentity,
} from "./policy";

export interface AccessContext {
  decision: AccessDecision;
  identity: VerifiedIdentity | null;
  accountId: string | null;
}

export async function loadMembership(sql: Sql, subject: string): Promise<MembershipRecord | null> {
  // Prefer the live account; a revoked-only history yields "revoked".
  const [row] = await sql<{ id: string; email: string; status: "active" | "revoked"; has_seat: boolean }[]>`
    select a.id, a.email, a.status, exists (select 1 from agi.seat_reservation s where s.account_id = a.id and s.state = 'active') as has_seat
      from agi.account a where a.auth_subject = ${subject}
     order by (a.status = 'active') desc, a.created_at desc limit 1`;
  return row ? { accountId: row.id, email: row.email, status: row.status, hasActiveSeat: row.has_seat } : null;
}

async function loadSession(sql: Sql, sessionId: string): Promise<SessionRecord | null> {
  const [row] = await sql<{ account_id: string; started_at: Date | string; last_seen_at: Date | string; ended_at: Date | string | null }[]>`
    select account_id, started_at, last_seen_at, ended_at from agi.session_activity where session_id = ${sessionId}`;
  // Normalize explicitly: a postgres.js client that has been passed to drizzle() returns timestamps as strings.
  return row
    ? { accountId: row.account_id, startedAt: new Date(row.started_at), lastSeenAt: new Date(row.last_seen_at), endedAt: row.ended_at === null ? null : new Date(row.ended_at) }
    : null;
}

export async function evaluateAccess(
  sql: Sql | null,
  provider: SessionProvider | null,
  requirement: Requirement,
  opts: { now?: Date; requestId?: string } = {},
): Promise<AccessContext> {
  const now = opts.now ?? new Date();
  if (!sql || !provider) return { decision: decideAccess({ configured: false, identity: null, membership: null, session: null, now, requirement }), identity: null, accountId: null };

  let identity: VerifiedIdentity | null;
  let membership: MembershipRecord | null = null;
  let session: SessionRecord | null = null;
  try {
    identity = await provider.getIdentity();
    if (identity) {
      membership = await loadMembership(sql, identity.subject);
      session = await loadSession(sql, identity.sessionId);
    }
  } catch (error) {
    if (!(error instanceof ProviderUnavailableError)) console.error("access evaluation failed", (error as Error).name);
    return { decision: { kind: "deny", reason: "unavailable" }, identity: null, accountId: null };
  }

  const decision = decideAccess({ configured: true, identity, membership, session, now, requirement });
  const accountId = membership?.accountId ?? null;

  if (decision.kind === "deny" && decision.endSession && identity && accountId) {
    await sql`
      insert into agi.session_activity (session_id, account_id, started_at, last_seen_at, ended_at, end_reason)
      values (${identity.sessionId}, ${accountId}, ${decision.startedAt ?? session?.startedAt ?? now}, ${now}, ${now}, ${decision.endSession})
      on conflict (session_id) do update set ended_at = excluded.ended_at, end_reason = excluded.end_reason
       where agi.session_activity.ended_at is null`;
    await recordAudit(sql, { actorType: "account", actorId: accountId, action: `session.${decision.endSession}`, targetType: "session", targetId: identity.sessionId, outcome: "success", requestId: opts.requestId });
    await provider.signOut().catch(() => undefined);
  } else if (decision.kind === "deny" && (decision.reason === "revoked" || decision.reason === "not_member") && identity) {
    await recordAudit(sql, { actorType: accountId ? "account" : "anonymous", actorId: accountId, action: "access.denied", outcome: "denied", requestId: opts.requestId, diff: { reason: decision.reason } });
  }

  const sessionStillValid = decision.kind === "allow" || (decision.kind === "deny" && (decision.reason === "mfa_enroll" || decision.reason === "mfa_challenge"));
  if (sessionStillValid && identity && accountId && decision.startedAt) {
    // Creates the row on first sight (anchored at authentication time) or refreshes last_seen at most once a minute.
    await sql`
      insert into agi.session_activity (session_id, account_id, started_at, last_seen_at)
      values (${identity.sessionId}, ${accountId}, ${decision.startedAt}, ${now})
      on conflict (session_id) do update set last_seen_at = excluded.last_seen_at
       where agi.session_activity.ended_at is null
         and agi.session_activity.last_seen_at < ${new Date(now.getTime() - SESSION_TOUCH_INTERVAL_MS)}`;
  }
  return { decision, identity, accountId };
}

/** Ends the current AGI session (sign-out). The provider session is signed out as well. */
export async function endCurrentSession(sql: Sql, provider: SessionProvider, requestId?: string): Promise<void> {
  const identity = await provider.getIdentity().catch(() => null);
  if (identity) {
    const membership = await loadMembership(sql, identity.subject);
    if (membership) {
      await sql`
        insert into agi.session_activity (session_id, account_id, started_at, last_seen_at, ended_at, end_reason)
        values (${identity.sessionId}, ${membership.accountId}, now(), now(), now(), 'sign_out')
        on conflict (session_id) do update set ended_at = now(), end_reason = 'sign_out' where agi.session_activity.ended_at is null`;
      await recordAudit(sql, { actorType: "account", actorId: membership.accountId, action: "auth.sign_out", targetType: "session", targetId: identity.sessionId, outcome: "success", requestId });
    }
  }
  await provider.signOut();
}
