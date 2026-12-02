// TEST-ONLY provider substitutes. They live outside src/ and are never imported by application code
// (enforced by tests/unit/no-test-substitutes.test.ts and the production smoke scan).
import { randomUUID } from "node:crypto";
import type { ProviderAdmin, SessionProvider } from "@/server/auth/ports";
import type { VerifiedIdentity } from "@/server/auth/policy";

export class FakeProviderAdmin implements ProviderAdmin {
  users = new Map<string, { subject: string; password: string; banned: boolean }>();
  failUpsert = false;
  failSend = false;
  failBan = false;
  sent: string[] = [];
  bans: string[] = [];

  async upsertFounderUser(email: string, password: string, canReuse: (subject: string) => Promise<boolean>) {
    if (this.failUpsert) throw new Error("simulated provider outage");
    const existing = this.users.get(email);
    if (existing) {
      if (!(await canReuse(existing.subject))) {
        const { ProviderConflictError } = await import("@/server/auth/ports");
        throw new ProviderConflictError();
      }
      existing.password = password;
      existing.banned = false;
      return { subject: existing.subject };
    }
    const subject = randomUUID();
    this.users.set(email, { subject, password, banned: false });
    return { subject };
  }

  async sendEmailVerification(email: string) {
    if (this.failSend) throw new Error("simulated mail failure");
    this.sent.push(email);
  }

  resets: string[] = [];
  async sendPasswordReset(email: string) {
    this.resets.push(email);
  }

  async banUser(subject: string) {
    if (this.failBan) throw new Error("simulated ban failure");
    this.bans.push(subject);
    for (const u of this.users.values()) if (u.subject === subject) u.banned = true;
  }
}

export class FakeSessionProvider implements SessionProvider {
  signedOut = 0;
  constructor(public identity: VerifiedIdentity | null, public fail = false) {}
  async getIdentity() {
    if (this.fail) {
      const { ProviderUnavailableError } = await import("@/server/auth/ports");
      throw new ProviderUnavailableError();
    }
    return this.identity;
  }
  async signOut() {
    this.signedOut++;
  }
}

export function identity(overrides: Partial<VerifiedIdentity> = {}): VerifiedIdentity {
  return {
    subject: randomUUID(),
    email: "founder@example.invalid",
    emailVerified: true,
    aal: "aal2",
    sessionId: randomUUID(),
    authenticatedAt: new Date(),
    hasVerifiedTotp: true,
    ...overrides,
  };
}
