import { describe, expect, it } from "vitest";
import {
  ABSOLUTE_LIFETIME_MS, decideAccess, denialRedirect, denialStatus, IDLE_TIMEOUT_MS,
  type AccessInput, type MembershipRecord, type VerifiedIdentity,
} from "@/server/auth/policy";

const now = new Date("2026-12-02T12:00:00Z");
const identity = (o: Partial<VerifiedIdentity> = {}): VerifiedIdentity => ({
  subject: "00000000-0000-4000-8000-000000000001",
  email: "a@example.invalid",
  emailVerified: true,
  aal: "aal2",
  sessionId: "00000000-0000-4000-8000-0000000000aa",
  authenticatedAt: new Date(now.getTime() - 60_000),
  hasVerifiedTotp: true,
  ...o,
});
const member: MembershipRecord = { accountId: "acc-1", email: "a@example.invalid", status: "active", hasActiveSeat: true };
const input = (o: Partial<AccessInput> = {}): AccessInput => ({
  configured: true, identity: identity(), membership: member, session: null, now, requirement: "full", ...o,
});
const reason = (i: AccessInput) => {
  const d = decideAccess(i);
  return d.kind === "allow" ? "allow" : d.reason;
};

describe("decideAccess", () => {
  it("allows a verified, MFA-assured, active founder with a fresh session", () => {
    expect(reason(input())).toBe("allow");
  });

  it("fails closed when configuration is missing, even with a valid identity", () => {
    expect(reason(input({ configured: false }))).toBe("unavailable");
  });

  it("denies unauthenticated requests", () => {
    expect(reason(input({ identity: null }))).toBe("unauthenticated");
    expect(reason(input({ identity: identity({ sessionId: "" }) }))).toBe("unauthenticated");
  });

  it("denies a provider-authenticated user without AGI membership (provider session alone is insufficient)", () => {
    expect(reason(input({ membership: null }))).toBe("not_member");
    expect(reason(input({ membership: { ...member, hasActiveSeat: false } }))).toBe("not_member");
  });

  it("denies an identity whose provider email no longer matches the invited membership", () => {
    expect(reason(input({ identity: identity({ email: "changed@example.invalid" }) }))).toBe("not_member");
    expect(reason(input({ identity: identity({ email: null }) }))).toBe("not_member");
    expect(reason(input({ identity: identity({ email: "A@Example.INVALID" }) }))).toBe("allow");
  });

  it("denies revoked accounts before any other check", () => {
    expect(reason(input({ membership: { ...member, status: "revoked" }, identity: identity({ emailVerified: false }) }))).toBe("revoked");
  });

  it("denies unverified email", () => {
    expect(reason(input({ identity: identity({ emailVerified: false }) }))).toBe("email_unverified");
  });

  it("requires MFA: enrollment when no factor, challenge when a factor exists", () => {
    expect(reason(input({ identity: identity({ aal: "aal1", hasVerifiedTotp: false }) }))).toBe("mfa_enroll");
    expect(reason(input({ identity: identity({ aal: "aal1", hasVerifiedTotp: true }) }))).toBe("mfa_challenge");
  });

  it("lets an aal1 member reach only the MFA setup requirement", () => {
    expect(reason(input({ identity: identity({ aal: "aal1", hasVerifiedTotp: false }), requirement: "mfa-setup" }))).toBe("allow");
    expect(reason(input({ identity: identity({ aal: "aal1" }), requirement: "full" }))).toBe("mfa_challenge");
  });

  it("does not let mfa-setup bypass membership, email or session checks", () => {
    expect(reason(input({ membership: null, requirement: "mfa-setup" }))).toBe("not_member");
    expect(reason(input({ identity: identity({ emailVerified: false }), requirement: "mfa-setup" }))).toBe("email_unverified");
  });

  it("enforces the 30-minute idle timeout from the last seen time", () => {
    const session = (idleMs: number) => ({ accountId: "acc-1", startedAt: new Date(now.getTime() - 3_600_000), lastSeenAt: new Date(now.getTime() - idleMs), endedAt: null });
    expect(reason(input({ session: session(IDLE_TIMEOUT_MS) }))).toBe("allow");
    const d = decideAccess(input({ session: session(IDLE_TIMEOUT_MS + 1) }));
    expect(d).toMatchObject({ kind: "deny", reason: "idle_timeout", endSession: "idle_timeout" });
  });

  it("enforces the 12-hour absolute lifetime anchored at the stored session start", () => {
    const session = (ageMs: number) => ({ accountId: "acc-1", startedAt: new Date(now.getTime() - ageMs), lastSeenAt: new Date(now.getTime() - 1000), endedAt: null });
    expect(reason(input({ session: session(ABSOLUTE_LIFETIME_MS) }))).toBe("allow");
    expect(decideAccess(input({ session: session(ABSOLUTE_LIFETIME_MS + 1) }))).toMatchObject({ reason: "absolute_timeout", endSession: "absolute_timeout" });
  });

  it("does not let a refreshed identity (newer authentication time) reset an existing session's start", () => {
    const startedAt = new Date(now.getTime() - ABSOLUTE_LIFETIME_MS - 60_000);
    const refreshed = identity({ authenticatedAt: new Date(now.getTime() - 1000) });
    const d = decideAccess(input({ identity: refreshed, session: { accountId: "acc-1", startedAt, lastSeenAt: new Date(now.getTime() - 1000), endedAt: null } }));
    expect(d).toMatchObject({ kind: "deny", reason: "absolute_timeout" });
  });

  it("anchors a first-seen session at the provider authentication time, not at first sight", () => {
    const old = identity({ authenticatedAt: new Date(now.getTime() - ABSOLUTE_LIFETIME_MS - 1) });
    expect(reason(input({ identity: old }))).toBe("absolute_timeout");
    const d = decideAccess(input());
    expect(d.kind === "allow" && d.startedAt.getTime()).toBe(now.getTime() - 60_000);
  });

  it("denies ended sessions and sessions that belong to another account", () => {
    const base = { startedAt: now, lastSeenAt: now };
    expect(reason(input({ session: { ...base, accountId: "acc-1", endedAt: now } }))).toBe("session_ended");
    expect(reason(input({ session: { ...base, accountId: "acc-2", endedAt: null } }))).toBe("session_ended");
  });
});

describe("denial mapping", () => {
  it("maps reasons to generic pages and safe statuses", () => {
    expect(denialRedirect("unauthenticated", "/app")).toBe("/sign-in?next=%2Fapp");
    expect(denialRedirect("revoked", "/app")).toBe("/access?reason=revoked");
    expect(denialRedirect("idle_timeout", "/app")).toBe("/access?reason=session-expired");
    expect(denialRedirect("unavailable", "/app")).toBe("/access?reason=unavailable");
    expect(denialStatus("unauthenticated")).toBe(401);
    expect(denialStatus("absolute_timeout")).toBe(401);
    expect(denialStatus("mfa_enroll")).toBe(403);
    expect(denialStatus("not_member")).toBe(403);
    expect(denialStatus("unavailable")).toBe(503);
  });
});
