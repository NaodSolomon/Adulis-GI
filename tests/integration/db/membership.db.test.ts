// Category: REAL PostgreSQL + MOCKED provider. Synthetic data only.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { endCurrentSession, evaluateAccess } from "@/server/auth/access";
import {
  cleanupMembership, createInvitation, inspectInvitation, MembershipError, redeemInvitation, revokeAccount,
} from "@/server/auth/membership";
import { ABSOLUTE_LIFETIME_MS, IDLE_TIMEOUT_MS } from "@/server/auth/policy";
import { consumeRateLimit } from "@/server/auth/rate-limit";
import { hashToken, newInvitationToken } from "@/server/auth/tokens";
import { FakeProviderAdmin, FakeSessionProvider, identity } from "../../support/fake-provider";
import { createTestDb, type TestDb } from "../../support/test-db";

let db: TestDb;
const PW = "Synthetic-Passw0rd";
let n = 0;
const email = () => `founder${++n}-${Date.now()}@example.invalid`;

beforeAll(async () => {
  db = await createTestDb();
});
afterAll(async () => {
  await db?.drop();
});

async function resetMembership() {
  // Owner-only reset between tests. audit_event is append-only, so it is never cleared.
  await db.owner.unsafe(`
    update agi.seat_reservation set state = 'available', invitation_id = null, account_id = null, expires_at = null;
    delete from agi.session_activity; delete from agi.invitation; delete from agi.account; delete from agi.rate_limit;`);
}

async function seatStates() {
  return (await db.owner<{ state: string }[]>`select state from agi.seat_reservation order by seat_no`).map((r) => r.state);
}

async function invariants() {
  const [r] = await db.owner<{ active_accounts: number; active_seats: number; held: number; orphan_active: number }[]>`
    select (select count(*)::int from agi.account where status = 'active') as active_accounts,
           (select count(*)::int from agi.seat_reservation where state = 'active') as active_seats,
           (select count(*)::int from agi.seat_reservation where state <> 'available') as held,
           (select count(*)::int from agi.account a where a.status = 'active'
              and not exists (select 1 from agi.seat_reservation s where s.account_id = a.id)) as orphan_active`;
  expect(r!.active_accounts).toBe(r!.active_seats);
  expect(r!.held).toBeLessThanOrEqual(3);
  expect(r!.orphan_active).toBe(0);
}

async function onboard(admin = new FakeProviderAdmin()) {
  const e = email();
  const inv = await createInvitation(db.runtime, { email: e, issuer: { kind: "operator" } });
  const res = await redeemInvitation(db.runtime, admin, { token: inv.token, password: PW });
  if (!res.ok) throw new Error(`redeem failed: ${res.reason}`);
  const subject = admin.users.get(e)!.subject;
  return { email: e, accountId: res.accountId, subject, admin };
}

describe("database", () => {
  it("applies migrations to a fresh database and re-running them is a no-op", async () => {
    expect(db.migrationsApplied).toBe(4);
    const tables = await db.owner<{ table_name: string }[]>`select table_name from information_schema.tables where table_schema = 'agi' order by 1`;
    expect(tables.map((t) => t.table_name)).toEqual(expect.arrayContaining(["account", "audit_event", "invitation", "rate_limit", "seat_reservation", "session_activity"]));
    expect(await seatStates()).toEqual(["available", "available", "available"]);
  });

  it("enforces seat, invitation and account constraints at the database level", async () => {
    const code = async (q: Promise<unknown>) => q.then(() => "ok", (e: { code?: string }) => e.code);
    expect(await code(db.owner`insert into agi.seat_reservation (seat_no) values (4)`)).toBe("23514");
    expect(await code(db.owner`update agi.seat_reservation set state = 'active' where seat_no = 1`)).toBe("23514");
    expect(await code(db.owner`insert into agi.invitation (email, token_hash, issuer_kind, created_at, expires_at)
      values ('x@example.invalid', 'h1', 'operator', now(), now() + interval '49 hours')`)).toBe("23514");
    expect(await code(db.owner`insert into agi.invitation (email, token_hash, issuer_kind, created_at, expires_at)
      values ('Mixed@Example.invalid', 'h2', 'operator', now(), now() + interval '1 hour')`)).toBe("23514");
    const subject = crypto.randomUUID();
    await db.owner`insert into agi.account (auth_subject, email) values (${subject}, 'u1@example.invalid')`;
    expect(await code(db.owner`insert into agi.account (auth_subject, email) values (${subject}, 'u2@example.invalid')`)).toBe("23505");
    expect(await code(db.owner`insert into agi.account (auth_subject, email) values (${crypto.randomUUID()}, 'u1@example.invalid')`)).toBe("23505");
    await resetMembership();
  });

  it("restricts the runtime role: append-only audit, fixed seat rows, no DDL, no migration state", async () => {
    const code = async (q: Promise<unknown>) => q.then(() => "ok", (e: { code?: string }) => e.code);
    await db.runtime`insert into agi.audit_event (actor_type, action, outcome) values ('system', 'test.probe', 'success')`;
    expect(await code(db.runtime`update agi.audit_event set action = 'tampered'`)).toBe("42501");
    expect(await code(db.runtime`delete from agi.audit_event`)).toBe("42501");
    expect(await code(db.runtime.unsafe("truncate agi.audit_event"))).toBe("42501");
    expect(await code(db.runtime`insert into agi.seat_reservation (seat_no) values (2)`)).toBe("42501");
    expect(await code(db.runtime`delete from agi.seat_reservation`)).toBe("42501");
    expect(await code(db.runtime.unsafe("create table agi.intruder (id int)"))).toBe("42501");
    expect(await code(db.runtime.unsafe("drop table agi.account"))).toBe("42501");
    expect(await code(db.runtime`select * from drizzle.__drizzle_migrations`)).toBe("42501");
    // The owner is blocked from rewriting audit history too (trigger), not just the runtime role.
    expect(await code(db.owner`update agi.audit_event set action = 'tampered'`)).toBe("42501");
  });
});

describe("invitations and seats", () => {
  beforeEach(resetMembership);

  it("reserves a seat and stores only the token digest", async () => {
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    const [row] = await db.owner<{ token_hash: string; ttl: number }[]>`
      select token_hash, extract(epoch from expires_at - created_at)::int as ttl from agi.invitation where id = ${inv.invitationId}`;
    expect(row!.token_hash).toBe(hashToken(inv.token));
    expect(row!.ttl).toBe(48 * 3600);
    const dump = JSON.stringify(await db.owner`select * from agi.invitation`) + JSON.stringify(await db.owner`select * from agi.audit_event`);
    expect(dump).not.toContain(inv.token);
    expect(await seatStates()).toEqual(["reserved", "available", "available"]);
  });

  it("denies a fourth founder once three seats are reserved or active", async () => {
    await onboard();
    await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    await expect(createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } })).rejects.toMatchObject({ code: "no_seat_available" });
    await invariants();
  });

  it("never exceeds three seats under 10 concurrent reservations", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => createInvitation(db.newRuntimeClient(), { email: email(), issuer: { kind: "operator" } })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    for (const r of results) if (r.status === "rejected") expect(r.reason).toBeInstanceOf(MembershipError);
    expect(await seatStates()).toEqual(["reserved", "reserved", "reserved"]);
  });

  it("rejects duplicate open invitations and invitations for existing members", async () => {
    const e = email();
    await createInvitation(db.runtime, { email: e, issuer: { kind: "operator" } });
    await expect(createInvitation(db.runtime, { email: e.toUpperCase(), issuer: { kind: "operator" } })).rejects.toMatchObject({ code: "invitation_pending" });
    const m = await onboard();
    await expect(createInvitation(db.runtime, { email: m.email, issuer: { kind: "operator" } })).rejects.toMatchObject({ code: "already_member" });
  });

  it("only active founders may issue invitations", async () => {
    await expect(createInvitation(db.runtime, { email: email(), issuer: { kind: "account", accountId: crypto.randomUUID() } })).rejects.toMatchObject({ code: "issuer_not_member" });
    const m = await onboard();
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "account", accountId: m.accountId } });
    expect(inv.seatNo).toBe(2);
  });

  it("accepts a valid invitation once and rejects replay", async () => {
    const admin = new FakeProviderAdmin();
    const e = email();
    const inv = await createInvitation(db.runtime, { email: e, issuer: { kind: "operator" } });
    expect(await inspectInvitation(db.runtime, inv.token)).toMatchObject({ state: "valid", email: e });
    const first = await redeemInvitation(db.runtime, admin, { token: inv.token, password: PW });
    expect(first).toMatchObject({ ok: true, verificationEmailSent: true });
    expect(admin.sent).toEqual([e]);
    expect(await redeemInvitation(db.runtime, admin, { token: inv.token, password: PW })).toEqual({ ok: false, reason: "invalid" });
    expect(await inspectInvitation(db.runtime, inv.token)).toEqual({ state: "invalid" });
    expect(await seatStates()).toEqual(["active", "available", "available"]);
    await invariants();
  });

  it("rejects expired, unknown and malformed invitations", async () => {
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    await db.owner`update agi.invitation set created_at = now() - interval '49 hours', expires_at = now() - interval '1 hour' where id = ${inv.invitationId}`;
    expect(await inspectInvitation(db.runtime, inv.token)).toEqual({ state: "expired" });
    expect(await redeemInvitation(db.runtime, new FakeProviderAdmin(), { token: inv.token, password: PW })).toEqual({ ok: false, reason: "expired" });
    expect(await redeemInvitation(db.runtime, new FakeProviderAdmin(), { token: newInvitationToken(), password: PW })).toEqual({ ok: false, reason: "invalid" });
    expect(await redeemInvitation(db.runtime, new FakeProviderAdmin(), { token: "not-a-token", password: PW })).toEqual({ ok: false, reason: "invalid" });
    expect(await db.owner`select 1 from agi.account`).toHaveLength(0);
  });

  it("permits exactly one of 8 concurrent redemptions of the same invitation", async () => {
    const admin = new FakeProviderAdmin();
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    const results = await Promise.all(Array.from({ length: 8 }, () => redeemInvitation(db.newRuntimeClient(), admin, { token: inv.token, password: PW })));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    for (const r of results) if (!r.ok) expect(["in_progress", "invalid"]).toContain(r.reason);
    expect(await db.owner`select 1 from agi.account`).toHaveLength(1);
    await invariants();
  });

  it("recovers safely when the provider fails: no account, seat kept, retry succeeds", async () => {
    const admin = new FakeProviderAdmin();
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    admin.failUpsert = true;
    expect(await redeemInvitation(db.runtime, admin, { token: inv.token, password: PW })).toEqual({ ok: false, reason: "provider_error" });
    expect(await db.owner`select 1 from agi.account`).toHaveLength(0);
    expect(await seatStates()).toEqual(["reserved", "available", "available"]);
    const [claim] = await db.owner<{ claim_id: string | null }[]>`select claim_id from agi.invitation where id = ${inv.invitationId}`;
    expect(claim!.claim_id).toBeNull();
    admin.failUpsert = false;
    expect((await redeemInvitation(db.runtime, admin, { token: inv.token, password: PW })).ok).toBe(true);
    await invariants();
  });

  it("leaves no partial membership when the final transaction fails (identity already bound)", async () => {
    const admin = new FakeProviderAdmin();
    const existing = await onboard(admin);
    // Force a conflict: a second invitation whose provider user resolves to an already-bound subject.
    const e = email();
    const inv = await createInvitation(db.runtime, { email: e, issuer: { kind: "operator" } });
    admin.users.set(e, { subject: existing.subject, password: "Original-Password-1", banned: false });
    expect(await redeemInvitation(db.runtime, admin, { token: inv.token, password: "Attacker-Chosen-1" })).toEqual({ ok: false, reason: "conflict" });
    // The live member's provider credentials were never touched (guard runs before any provider write).
    expect(admin.users.get(e)!.password).toBe("Original-Password-1");
    const [row] = await db.owner<{ accepted_at: Date | null; claim_id: string | null }[]>`select accepted_at, claim_id from agi.invitation where id = ${inv.invitationId}`;
    expect(row).toEqual({ accepted_at: null, claim_id: null });
    expect(await seatStates()).toEqual(["active", "reserved", "available"]);
    await invariants();
  });

  it("still activates the account if the verification email fails (founder can resend)", async () => {
    const admin = new FakeProviderAdmin();
    admin.failSend = true;
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    expect(await redeemInvitation(db.runtime, admin, { token: inv.token, password: PW })).toMatchObject({ ok: true, verificationEmailSent: false });
  });

  it("does not let expired reservations consume seats permanently", async () => {
    const invs = [];
    for (let i = 0; i < 3; i++) invs.push(await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } }));
    await db.owner`update agi.invitation set created_at = now() - interval '49 hours', expires_at = now() - interval '1 hour' where id = ${invs[1]!.invitationId}`;
    await db.owner`update agi.seat_reservation set expires_at = now() - interval '1 hour' where invitation_id = ${invs[1]!.invitationId}`;
    const fresh = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    expect(fresh.seatNo).toBe(2);
    expect(await inspectInvitation(db.runtime, invs[1]!.token)).toEqual({ state: "expired" });
    // Cleanup also releases expired reservations on its own.
    await db.owner`update agi.invitation set created_at = now() - interval '49 hours', expires_at = now() - interval '1 hour' where id = ${fresh.invitationId}`;
    await cleanupMembership(db.runtime, new FakeProviderAdmin());
    expect(await seatStates()).toEqual(["reserved", "available", "reserved"]);
  });

  it("rejects completion when the invitation expired while its claim was in flight", async () => {
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    const admin = new FakeProviderAdmin();
    const slow = Object.assign(Object.create(admin), {
      upsertFounderUser: async (e: string, p: string, c: (s: string) => Promise<boolean>) => {
        const r = await admin.upsertFounderUser(e, p, c);
        await db.owner`update agi.invitation set created_at = now() - interval '49 hours', expires_at = now() - interval '61 minutes' where id = ${inv.invitationId}`;
        return r;
      },
    });
    expect(await redeemInvitation(db.runtime, slow, { token: inv.token, password: PW })).toEqual({ ok: false, reason: "conflict" });
    expect(await db.owner`select 1 from agi.account`).toHaveLength(0);
  });

  it("lets a redemption retry after an abandoned claim lease expires", async () => {
    const inv = await createInvitation(db.runtime, { email: email(), issuer: { kind: "operator" } });
    await db.owner`update agi.invitation set claim_id = gen_random_uuid(), claim_expires_at = now() + interval '5 minutes' where id = ${inv.invitationId}`;
    expect(await redeemInvitation(db.runtime, new FakeProviderAdmin(), { token: inv.token, password: PW })).toEqual({ ok: false, reason: "in_progress" });
    await db.owner`update agi.invitation set claim_expires_at = now() - interval '1 second' where id = ${inv.invitationId}`;
    expect((await redeemInvitation(db.runtime, new FakeProviderAdmin(), { token: inv.token, password: PW })).ok).toBe(true);
  });
});

describe("revocation", () => {
  beforeEach(resetMembership);

  it("revokes: account revoked, seat released, sessions ended, provider banned", async () => {
    const a = await onboard();
    const b = await onboard(a.admin);
    await db.runtime`insert into agi.session_activity (session_id, account_id, started_at, last_seen_at) values (gen_random_uuid(), ${b.accountId}, now(), now())`;
    const result = await revokeAccount(db.runtime, a.admin, { accountId: b.accountId, actor: { kind: "account", accountId: a.accountId } });
    expect(result.providerBanned).toBe(true);
    expect(a.admin.bans).toEqual([b.subject]);
    const [acct] = await db.owner<{ status: string }[]>`select status from agi.account where id = ${b.accountId}`;
    expect(acct!.status).toBe("revoked");
    expect(await db.owner`select 1 from agi.session_activity where account_id = ${b.accountId} and ended_at is null`).toHaveLength(0);
    expect(await seatStates()).toEqual(["active", "available", "available"]);
    await invariants();
  });

  it("denies access by database state even when the provider ban fails, and cleanup retries the ban", async () => {
    const a = await onboard();
    const b = await onboard(a.admin);
    a.admin.failBan = true;
    expect((await revokeAccount(db.runtime, a.admin, { accountId: b.accountId, actor: { kind: "operator" } })).providerBanned).toBe(false);
    const ctx = await evaluateAccess(db.runtime, new FakeSessionProvider(identity({ subject: b.subject, email: b.email })), "full");
    expect(ctx.decision).toMatchObject({ kind: "deny", reason: "revoked" });
    a.admin.failBan = false;
    expect((await cleanupMembership(db.runtime, a.admin)).bansFailed).toBe(0);
    expect(a.admin.bans).toContain(b.subject);
  });

  it("refuses to revoke the last active founder without the explicit operator override", async () => {
    const a = await onboard();
    await expect(revokeAccount(db.runtime, a.admin, { accountId: a.accountId, actor: { kind: "operator" } })).rejects.toMatchObject({ code: "last_active_founder" });
    await revokeAccount(db.runtime, a.admin, { accountId: a.accountId, actor: { kind: "operator" }, allowLastActiveFounder: true });
  });

  it("serializes concurrent revocations so at least one founder always remains", async () => {
    const a = await onboard();
    const b = await onboard(a.admin);
    const results = await Promise.allSettled([
      revokeAccount(db.newRuntimeClient(), a.admin, { accountId: a.accountId, actor: { kind: "operator" } }),
      revokeAccount(db.newRuntimeClient(), a.admin, { accountId: b.accountId, actor: { kind: "operator" } }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const [row] = await db.owner<{ n: number }[]>`select count(*)::int as n from agi.account where status = 'active'`;
    expect(row!.n).toBe(1);
  });

  it("allows re-inviting a revoked founder, keeping the revoked row as history", async () => {
    const a = await onboard();
    const b = await onboard(a.admin);
    await revokeAccount(db.runtime, a.admin, { accountId: b.accountId, actor: { kind: "operator" } });
    const inv = await createInvitation(db.runtime, { email: b.email, issuer: { kind: "operator" } });
    const res = await redeemInvitation(db.runtime, a.admin, { token: inv.token, password: PW });
    expect(res.ok).toBe(true);
    expect(a.admin.users.get(b.email)!.banned).toBe(false);
    expect(await db.owner`select 1 from agi.account where email = ${b.email}`).toHaveLength(2);
    await invariants();
  });
});

describe("access evaluation and sessions (real DB, mocked provider)", () => {
  beforeEach(resetMembership);

  it("denies unauthenticated requests and provider failures fail closed", async () => {
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(null), "full")).decision).toMatchObject({ reason: "unauthenticated" });
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(identity(), true), "full")).decision).toMatchObject({ reason: "unavailable" });
    expect((await evaluateAccess(null, null, "full")).decision).toMatchObject({ reason: "unavailable" });
  });

  it("denies an authenticated but uninvited provider user and audits it", async () => {
    const before = await db.owner`select 1 from agi.audit_event where action = 'access.denied'`;
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(identity()), "full")).decision).toMatchObject({ reason: "not_member" });
    expect((await db.owner`select 1 from agi.audit_event where action = 'access.denied'`).length).toBe(before.length + 1);
  });

  it("denies unverified email and missing MFA; allows full assurance and records the session", async () => {
    const m = await onboard();
    const base = { subject: m.subject, email: m.email };
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(identity({ ...base, emailVerified: false })), "full")).decision).toMatchObject({ reason: "email_unverified" });
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(identity({ ...base, aal: "aal1", hasVerifiedTotp: false })), "full")).decision).toMatchObject({ reason: "mfa_enroll" });
    const authAt = new Date(Date.now() - 5 * 60_000);
    const id = identity({ ...base, authenticatedAt: authAt });
    const ctx = await evaluateAccess(db.runtime, new FakeSessionProvider(id), "full");
    expect(ctx.decision.kind).toBe("allow");
    // Read through the runtime client: the owner client went through drizzle(), which returns timestamps as strings.
    const [row] = await db.runtime<{ started_at: Date; account_id: string }[]>`select started_at, account_id from agi.session_activity where session_id = ${id.sessionId}`;
    expect(row!.account_id).toBe(m.accountId);
    expect(row!.started_at).toBeInstanceOf(Date);
    expect(row!.started_at.getTime()).toBe(authAt.getTime());
  });

  it("enforces the idle timeout and then treats the session as ended", async () => {
    const m = await onboard();
    const id = identity({ subject: m.subject, email: m.email });
    const provider = new FakeSessionProvider(id);
    expect((await evaluateAccess(db.runtime, provider, "full")).decision.kind).toBe("allow");
    await db.owner`update agi.session_activity set last_seen_at = now() - make_interval(secs => ${IDLE_TIMEOUT_MS / 1000 + 60}) where session_id = ${id.sessionId}`;
    expect((await evaluateAccess(db.runtime, provider, "full")).decision).toMatchObject({ reason: "idle_timeout" });
    expect(provider.signedOut).toBe(1);
    const [row] = await db.owner<{ end_reason: string }[]>`select end_reason from agi.session_activity where session_id = ${id.sessionId}`;
    expect(row!.end_reason).toBe("idle_timeout");
    expect((await evaluateAccess(db.runtime, provider, "full")).decision).toMatchObject({ reason: "session_ended" });
  });

  it("enforces the absolute lifetime and a refresh cannot extend it", async () => {
    const m = await onboard();
    const id = identity({ subject: m.subject, email: m.email, authenticatedAt: new Date(Date.now() - ABSOLUTE_LIFETIME_MS + 120_000) });
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(id), "full")).decision.kind).toBe("allow");
    // A refreshed token for the same session reports a newer time; the stored anchor must win.
    const refreshed = { ...id, authenticatedAt: new Date() };
    const later = new Date(Date.now() + 180_000);
    const ctx = await evaluateAccess(db.runtime, new FakeSessionProvider(refreshed), "full", { now: later });
    expect(ctx.decision).toMatchObject({ reason: "absolute_timeout" });
    // The anchor itself is immutable at the database level.
    await expect(db.runtime`update agi.session_activity set started_at = now() where session_id = ${id.sessionId}`).rejects.toMatchObject({ code: "42501" });
  });

  it("sign-out ends application access even if the provider token is still presented", async () => {
    const m = await onboard();
    const provider = new FakeSessionProvider(identity({ subject: m.subject, email: m.email }));
    expect((await evaluateAccess(db.runtime, provider, "full")).decision.kind).toBe("allow");
    await endCurrentSession(db.runtime, provider);
    expect(provider.signedOut).toBe(1);
    expect((await evaluateAccess(db.runtime, provider, "full")).decision).toMatchObject({ reason: "session_ended" });
  });

  it("revocation denies a session whose provider token is still valid", async () => {
    const a = await onboard();
    const b = await onboard(a.admin);
    const provider = new FakeSessionProvider(identity({ subject: b.subject, email: b.email }));
    expect((await evaluateAccess(db.runtime, provider, "full")).decision.kind).toBe("allow");
    await revokeAccount(db.runtime, a.admin, { accountId: b.accountId, actor: { kind: "operator" } });
    expect((await evaluateAccess(db.runtime, provider, "full")).decision).toMatchObject({ reason: "revoked" });
  });

  it("an identity cannot claim another founder's session", async () => {
    const a = await onboard();
    const b = await onboard(a.admin);
    const shared = crypto.randomUUID();
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(identity({ subject: a.subject, email: a.email, sessionId: shared })), "full")).decision.kind).toBe("allow");
    expect((await evaluateAccess(db.runtime, new FakeSessionProvider(identity({ subject: b.subject, email: b.email, sessionId: shared })), "full")).decision).toMatchObject({ reason: "session_ended" });
  });
});

describe("rate limiting", () => {
  beforeEach(resetMembership);

  it("allows up to the limit, blocks the next attempt, and resets after the window", async () => {
    const rule = { limit: 5, windowSeconds: 900 };
    const outcomes = [];
    for (let i = 0; i < 6; i++) outcomes.push(await consumeRateLimit(db.runtime, "test", "client-a", rule));
    expect(outcomes).toEqual([true, true, true, true, true, false]);
    expect(await consumeRateLimit(db.runtime, "test", "client-b", rule)).toBe(true);
    await db.owner`update agi.rate_limit set window_start = now() - interval '16 minutes'`;
    expect(await consumeRateLimit(db.runtime, "test", "client-a", rule)).toBe(true);
  });

  it("counts correctly under concurrency", async () => {
    const rule = { limit: 5, windowSeconds: 900 };
    const results = await Promise.all(Array.from({ length: 12 }, () => consumeRateLimit(db.newRuntimeClient(), "test", "burst", rule)));
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("cleanup prunes stale rate-limit windows", async () => {
    await consumeRateLimit(db.runtime, "test", "stale", { limit: 5, windowSeconds: 60 });
    await db.owner`update agi.rate_limit set window_start = now() - interval '2 days'`;
    await cleanupMembership(db.runtime, new FakeProviderAdmin());
    expect(await db.owner`select 1 from agi.rate_limit`).toHaveLength(0);
  });

  it("stores only hashed keys", async () => {
    await consumeRateLimit(db.runtime, "sign-in:email", "someone@example.invalid", { limit: 5, windowSeconds: 60 });
    expect(JSON.stringify(await db.owner`select * from agi.rate_limit`)).not.toContain("someone@example.invalid");
  });
});
