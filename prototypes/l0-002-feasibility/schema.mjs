// THROWAWAY synthetic schema for AGI-L0-002 feasibility only. It loosely follows the
// S01/S02 seat/invitation/audit shapes and a simplified Level 1 catalogue so that
// migration, concurrency, capacity and backup behaviour can be measured. It is NOT
// the reviewed AGI-L0-003 / AGI-L1-001 schema.
import { sql } from "drizzle-orm";
import {
  check, date, index, integer, jsonb, numeric, pgEnum, pgTable, smallint, text, timestamp, uuid,
} from "drizzle-orm/pg-core";

export const seatState = pgEnum("seat_state", ["available", "pending", "active"]);

export const invitation = pgTable("invitation", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: text("token_hash").notNull().unique(),
  email: text("email").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
});

export const seatReservation = pgTable("seat_reservation", {
  seatNo: smallint("seat_no").primaryKey(),
  state: seatState("state").notNull().default("available"),
  invitationId: uuid("invitation_id").references(() => invitation.id).unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}, (t) => [check("seat_no_range", sql`${t.seatNo} between 1 and 3`)]);

export const auditEvent = pgTable("audit_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  detail: jsonb("detail"),
});

export const opportunityMaster = pgTable("opportunity_master", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  organization: text("organization"),
  categories: text("categories").array().notNull(),
  summary: text("summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("opportunity_master_title_idx").on(t.title)]);

export const programCycle = pgTable("program_cycle", {
  id: uuid("id").primaryKey().defaultRandom(),
  masterId: uuid("master_id").notNull().references(() => opportunityMaster.id),
  cycleLabel: text("cycle_label").notNull(),
  deadlineDate: date("deadline_date"),
  deadlinePrecision: text("deadline_precision").notNull().default("unknown"),
  amount: numeric("amount", { precision: 18, scale: 2 }),
  currency: text("currency"),
  notes: text("notes"),
}, (t) => [index("program_cycle_master_idx").on(t.masterId), index("program_cycle_deadline_idx").on(t.deadlineDate)]);

export const evidence = pgTable("evidence", {
  id: uuid("id").primaryKey().defaultRandom(),
  cycleId: uuid("cycle_id").notNull().references(() => programCycle.id),
  sourceUrl: text("source_url").notNull(),
  excerpt: text("excerpt"),
  capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("evidence_cycle_idx").on(t.cycleId)]);

export const directoryEntity = pgTable("directory_entity", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), // investor | organization | startup | report
  name: text("name").notNull(),
  profile: text("profile"),
  sizeHint: integer("size_hint"),
}, (t) => [index("directory_entity_kind_name_idx").on(t.kind, t.name)]);

export const note = pgTable("note", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerSeat: smallint("owner_seat").notNull(),
  targetId: uuid("target_id").notNull(),
  body: text("body").notNull(),
});
