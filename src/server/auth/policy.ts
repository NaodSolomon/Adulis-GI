// Pure access policy (AGI-16 §3, D-15). No I/O: every input is passed in, so it is exhaustively unit-testable.

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const ABSOLUTE_LIFETIME_MS = 12 * 60 * 60 * 1000;
export const INVITATION_TTL_HOURS = 48;
export const SESSION_TOUCH_INTERVAL_MS = 60 * 1000;

export type Aal = "aal1" | "aal2";

/** Identity as verified by the managed provider. Never built from client-supplied data. */
export interface VerifiedIdentity {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  aal: Aal;
  sessionId: string;
  /** Earliest authentication-method timestamp of this provider session (anchors the absolute lifetime). */
  authenticatedAt: Date | null;
  hasVerifiedTotp: boolean;
}

export interface MembershipRecord {
  accountId: string;
  email: string;
  status: "active" | "revoked";
  hasActiveSeat: boolean;
}

export interface SessionRecord {
  accountId: string;
  startedAt: Date;
  lastSeenAt: Date;
  endedAt: Date | null;
}

/** "full": business access. "mfa-setup": member with a valid session who still needs MFA enrollment or challenge. */
export type Requirement = "full" | "mfa-setup";

export type DenyReason =
  | "unavailable"
  | "unauthenticated"
  | "not_member"
  | "revoked"
  | "email_unverified"
  | "session_ended"
  | "idle_timeout"
  | "absolute_timeout"
  | "mfa_enroll"
  | "mfa_challenge";

export type AccessDecision =
  | { kind: "allow"; startedAt: Date }
  | { kind: "deny"; reason: DenyReason; endSession?: "idle_timeout" | "absolute_timeout"; startedAt?: Date };

export interface AccessInput {
  configured: boolean;
  identity: VerifiedIdentity | null;
  membership: MembershipRecord | null;
  session: SessionRecord | null;
  now: Date;
  requirement: Requirement;
}

/** Ordered, fail-closed access decision. Every check must pass; anything unexpected denies. */
export function decideAccess({ configured, identity, membership, session, now, requirement }: AccessInput): AccessDecision {
  if (!configured) return { kind: "deny", reason: "unavailable" };
  if (!identity || !identity.subject || !identity.sessionId) return { kind: "deny", reason: "unauthenticated" };
  if (!membership) return { kind: "deny", reason: "not_member" };
  if (membership.status === "revoked") return { kind: "deny", reason: "revoked" };
  if (membership.status !== "active" || !membership.hasActiveSeat) return { kind: "deny", reason: "not_member" };
  // A provider-side email change detaches the identity from the invited membership until an operator reconciles it.
  if ((identity.email ?? "").toLowerCase() !== membership.email) return { kind: "deny", reason: "not_member" };
  if (!identity.emailVerified) return { kind: "deny", reason: "email_unverified" };

  if (session) {
    if (session.accountId !== membership.accountId || session.endedAt) return { kind: "deny", reason: "session_ended" };
    if (now.getTime() - session.lastSeenAt.getTime() > IDLE_TIMEOUT_MS) {
      return { kind: "deny", reason: "idle_timeout", endSession: "idle_timeout" };
    }
  }
  // The anchor never moves on refresh: an existing row keeps its start; a new row starts at authentication time.
  const startedAt = session?.startedAt ?? identity.authenticatedAt ?? now;
  if (now.getTime() - startedAt.getTime() > ABSOLUTE_LIFETIME_MS) {
    return { kind: "deny", reason: "absolute_timeout", endSession: "absolute_timeout", startedAt };
  }

  if (identity.aal !== "aal2") {
    const reason = identity.hasVerifiedTotp ? "mfa_challenge" : "mfa_enroll";
    if (requirement === "mfa-setup") return { kind: "allow", startedAt };
    return { kind: "deny", reason, startedAt };
  }
  return { kind: "allow", startedAt };
}

/** Where a denied page request is sent. Generic reasons only: no internal detail. */
export function denialRedirect(reason: DenyReason, nextPath: string): string {
  switch (reason) {
    case "unauthenticated":
      return `/sign-in?next=${encodeURIComponent(nextPath)}`;
    case "mfa_enroll":
      return `/mfa/enroll?next=${encodeURIComponent(nextPath)}`;
    case "mfa_challenge":
      return `/mfa/challenge?next=${encodeURIComponent(nextPath)}`;
    case "email_unverified":
      return "/verify-email";
    case "session_ended":
    case "idle_timeout":
    case "absolute_timeout":
      return "/access?reason=session-expired";
    case "revoked":
      return "/access?reason=revoked";
    case "not_member":
      return "/access?reason=unauthorized";
    case "unavailable":
      return "/access?reason=unavailable";
  }
}

/** HTTP status for a denied API request. */
export function denialStatus(reason: DenyReason): 401 | 403 | 503 {
  if (reason === "unavailable") return 503;
  if (reason === "unauthenticated" || reason === "session_ended" || reason === "idle_timeout" || reason === "absolute_timeout") return 401;
  return 403;
}
