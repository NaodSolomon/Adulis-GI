import type { VerifiedIdentity } from "./policy";

/** Per-request provider session (cookie-bound). */
export interface SessionProvider {
  /** Returns null when there is no valid provider session. Throws ProviderUnavailableError on provider failure. */
  getIdentity(): Promise<VerifiedIdentity | null>;
  signOut(): Promise<void>;
}

/** Privileged provider operations, used only by server-side membership services. */
export interface ProviderAdmin {
  /**
   * Creates the provider user, or (re-invite of the same email) resets its password, lifts a ban and removes old
   * MFA factors. Idempotent. `canReuse` is consulted BEFORE any write to an existing provider user; if it returns
   * false the call fails with ProviderConflictError and nothing is changed.
   */
  upsertFounderUser(email: string, password: string, canReuse: (subject: string) => Promise<boolean>): Promise<{ subject: string }>;
  sendEmailVerification(email: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  banUser(subject: string): Promise<void>;
}

export class ProviderConflictError extends Error {
  constructor(message = "provider identity is bound to a live account") {
    super(message);
    this.name = "ProviderConflictError";
  }
}

export class ProviderUnavailableError extends Error {
  constructor(message = "authentication provider unavailable") {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}
