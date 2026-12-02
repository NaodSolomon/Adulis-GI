import type { VerifiedIdentity } from "./policy";

/** Per-request provider session (cookie-bound). */
export interface SessionProvider {
  /** Returns null when there is no valid provider session. Throws ProviderUnavailableError on provider failure. */
  getIdentity(): Promise<VerifiedIdentity | null>;
  signOut(): Promise<void>;
}

/** Privileged provider operations, used only by server-side membership services. */
export interface ProviderAdmin {
  /** Creates the provider user, or (re-invite of the same email) resets its password and lifts a ban. Idempotent. */
  upsertFounderUser(email: string, password: string): Promise<{ subject: string }>;
  sendEmailVerification(email: string): Promise<void>;
  banUser(subject: string): Promise<void>;
}

export class ProviderUnavailableError extends Error {
  constructor(message = "authentication provider unavailable") {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}
