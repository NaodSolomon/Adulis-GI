// AGI-L0-003 authentication schema (approved S01/S02 subset + D-19 session activity).
// Lives in the dedicated "agi" schema, which is never exposed through the Supabase Data API.
import { sql } from "drizzle-orm";
import {
  check, index, integer, jsonb, pgSchema, smallint, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

export const agi = pgSchema("agi");

export const accountStatus = agi.enum("account_status", ["active", "revoked"]);
export const seatState = agi.enum("seat_state", ["available", "reserved", "active"]);
export const issuerKind = agi.enum("issuer_kind", ["operator", "account"]);
export const actorType = agi.enum("actor_type", ["anonymous", "account", "operator", "system"]);
export const auditOutcome = agi.enum("audit_outcome", ["success", "denied", "failure"]);

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const account = agi.table("account", {
  id: uuid("id").primaryKey().defaultRandom(),
  authSubject: uuid("auth_subject").notNull(),
  email: text("email").notNull(),
  displayName: text("display_name"),
  status: accountStatus("status").notNull().default("active"),
  createdAt: ts("created_at").notNull().defaultNow(),
  revokedAt: ts("revoked_at"),
}, (t) => [
  // One live membership per provider identity and per email; revoked rows stay as history.
  uniqueIndex("account_auth_subject_live_uq").on(t.authSubject).where(sql`${t.status} <> 'revoked'`),
  uniqueIndex("account_email_live_uq").on(t.email).where(sql`${t.status} <> 'revoked'`),
  check("account_email_normalized", sql`${t.email} = lower(btrim(${t.email}))`),
  check("account_revoked_consistent", sql`(${t.status} = 'revoked') = (${t.revokedAt} is not null)`),
]);

export const invitation = agi.table("invitation", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  issuerKind: issuerKind("issuer_kind").notNull(),
  invitedBy: uuid("invited_by").references(() => account.id),
  createdAt: ts("created_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
  claimId: uuid("claim_id"),
  claimExpiresAt: ts("claim_expires_at"),
  acceptedAt: ts("accepted_at"),
  acceptedAccountId: uuid("accepted_account_id").references(() => account.id),
  revokedAt: ts("revoked_at"),
  revokeReason: text("revoke_reason"),
}, (t) => [
  uniqueIndex("invitation_open_email_uq").on(t.email).where(sql`${t.acceptedAt} is null and ${t.revokedAt} is null`),
  check("invitation_email_normalized", sql`${t.email} = lower(btrim(${t.email}))`),
  check("invitation_issuer_consistent", sql`(${t.issuerKind} = 'account') = (${t.invitedBy} is not null)`),
  check("invitation_lifetime_48h", sql`${t.expiresAt} <= ${t.createdAt} + interval '48 hours'`),
  check("invitation_single_outcome", sql`not (${t.acceptedAt} is not null and ${t.revokedAt} is not null)`),
  check("invitation_accept_consistent", sql`(${t.acceptedAt} is null) = (${t.acceptedAccountId} is null)`),
]);

export const seatReservation = agi.table("seat_reservation", {
  seatNo: smallint("seat_no").primaryKey(),
  state: seatState("state").notNull().default("available"),
  invitationId: uuid("invitation_id").references(() => invitation.id).unique(),
  accountId: uuid("account_id").references(() => account.id).unique(),
  expiresAt: ts("expires_at"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [
  check("seat_no_range", sql`${t.seatNo} between 1 and 3`),
  check("seat_state_refs", sql`
    (${t.state} = 'available' and ${t.invitationId} is null and ${t.accountId} is null and ${t.expiresAt} is null) or
    (${t.state} = 'reserved' and ${t.invitationId} is not null and ${t.accountId} is null and ${t.expiresAt} is not null) or
    (${t.state} = 'active' and ${t.accountId} is not null and ${t.invitationId} is null and ${t.expiresAt} is null)`),
]);

export const sessionActivity = agi.table("session_activity", {
  sessionId: uuid("session_id").primaryKey(), // provider session id (JWT session_id claim)
  accountId: uuid("account_id").notNull().references(() => account.id),
  startedAt: ts("started_at").notNull(),
  lastSeenAt: ts("last_seen_at").notNull(),
  endedAt: ts("ended_at"),
  endReason: text("end_reason"),
}, (t) => [
  index("session_activity_account_idx").on(t.accountId),
  check("session_end_consistent", sql`(${t.endedAt} is null) = (${t.endReason} is null)`),
  check("session_end_reason", sql`${t.endReason} in ('sign_out', 'idle_timeout', 'absolute_timeout', 'revoked')`),
]);

export const auditEvent = agi.table("audit_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  at: ts("at").notNull().defaultNow(),
  actorType: actorType("actor_type").notNull(),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  targetType: text("target_type"),
  targetId: text("target_id"),
  outcome: auditOutcome("outcome").notNull(),
  requestId: text("request_id"),
  diff: jsonb("diff"), // redacted detail only: never tokens, passwords or MFA material
}, (t) => [index("audit_event_at_idx").on(t.at)]);

export const rateLimit = agi.table("rate_limit", {
  key: text("key").primaryKey(), // SHA-256 of scope + identifier; no raw emails or IPs
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull(),
});
