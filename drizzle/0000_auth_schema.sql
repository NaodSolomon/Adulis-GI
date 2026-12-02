CREATE SCHEMA "agi";
--> statement-breakpoint
CREATE TYPE "agi"."account_status" AS ENUM('active', 'revoked');--> statement-breakpoint
CREATE TYPE "agi"."actor_type" AS ENUM('anonymous', 'account', 'operator', 'system');--> statement-breakpoint
CREATE TYPE "agi"."audit_outcome" AS ENUM('success', 'denied', 'failure');--> statement-breakpoint
CREATE TYPE "agi"."issuer_kind" AS ENUM('operator', 'account');--> statement-breakpoint
CREATE TYPE "agi"."seat_state" AS ENUM('available', 'reserved', 'active');--> statement-breakpoint
CREATE TABLE "agi"."account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_subject" uuid NOT NULL,
	"email" text NOT NULL,
	"display_name" text,
	"status" "agi"."account_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "account_email_normalized" CHECK ("agi"."account"."email" = lower(btrim("agi"."account"."email"))),
	CONSTRAINT "account_revoked_consistent" CHECK (("agi"."account"."status" = 'revoked') = ("agi"."account"."revoked_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "agi"."audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_type" "agi"."actor_type" NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"target_type" text,
	"target_id" text,
	"outcome" "agi"."audit_outcome" NOT NULL,
	"request_id" text,
	"diff" jsonb
);
--> statement-breakpoint
CREATE TABLE "agi"."invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL,
	"issuer_kind" "agi"."issuer_kind" NOT NULL,
	"invited_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"claim_id" uuid,
	"claim_expires_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"accepted_account_id" uuid,
	"revoked_at" timestamp with time zone,
	"revoke_reason" text,
	CONSTRAINT "invitation_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "invitation_email_normalized" CHECK ("agi"."invitation"."email" = lower(btrim("agi"."invitation"."email"))),
	CONSTRAINT "invitation_issuer_consistent" CHECK (("agi"."invitation"."issuer_kind" = 'account') = ("agi"."invitation"."invited_by" is not null)),
	CONSTRAINT "invitation_lifetime_48h" CHECK ("agi"."invitation"."expires_at" <= "agi"."invitation"."created_at" + interval '48 hours'),
	CONSTRAINT "invitation_single_outcome" CHECK (not ("agi"."invitation"."accepted_at" is not null and "agi"."invitation"."revoked_at" is not null)),
	CONSTRAINT "invitation_accept_consistent" CHECK (("agi"."invitation"."accepted_at" is null) = ("agi"."invitation"."accepted_account_id" is null))
);
--> statement-breakpoint
CREATE TABLE "agi"."rate_limit" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agi"."seat_reservation" (
	"seat_no" smallint PRIMARY KEY NOT NULL,
	"state" "agi"."seat_state" DEFAULT 'available' NOT NULL,
	"invitation_id" uuid,
	"account_id" uuid,
	"expires_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seat_reservation_invitation_id_unique" UNIQUE("invitation_id"),
	CONSTRAINT "seat_reservation_account_id_unique" UNIQUE("account_id"),
	CONSTRAINT "seat_no_range" CHECK ("agi"."seat_reservation"."seat_no" between 1 and 3),
	CONSTRAINT "seat_state_refs" CHECK (
    ("agi"."seat_reservation"."state" = 'available' and "agi"."seat_reservation"."invitation_id" is null and "agi"."seat_reservation"."account_id" is null and "agi"."seat_reservation"."expires_at" is null) or
    ("agi"."seat_reservation"."state" = 'reserved' and "agi"."seat_reservation"."invitation_id" is not null and "agi"."seat_reservation"."account_id" is null and "agi"."seat_reservation"."expires_at" is not null) or
    ("agi"."seat_reservation"."state" = 'active' and "agi"."seat_reservation"."account_id" is not null and "agi"."seat_reservation"."invitation_id" is null and "agi"."seat_reservation"."expires_at" is null))
);
--> statement-breakpoint
CREATE TABLE "agi"."session_activity" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"end_reason" text,
	CONSTRAINT "session_end_consistent" CHECK (("agi"."session_activity"."ended_at" is null) = ("agi"."session_activity"."end_reason" is null)),
	CONSTRAINT "session_end_reason" CHECK ("agi"."session_activity"."end_reason" in ('sign_out', 'idle_timeout', 'absolute_timeout', 'revoked'))
);
--> statement-breakpoint
ALTER TABLE "agi"."invitation" ADD CONSTRAINT "invitation_invited_by_account_id_fk" FOREIGN KEY ("invited_by") REFERENCES "agi"."account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agi"."invitation" ADD CONSTRAINT "invitation_accepted_account_id_account_id_fk" FOREIGN KEY ("accepted_account_id") REFERENCES "agi"."account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agi"."seat_reservation" ADD CONSTRAINT "seat_reservation_invitation_id_invitation_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "agi"."invitation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agi"."seat_reservation" ADD CONSTRAINT "seat_reservation_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "agi"."account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agi"."session_activity" ADD CONSTRAINT "session_activity_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "agi"."account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "account_auth_subject_live_uq" ON "agi"."account" USING btree ("auth_subject") WHERE "agi"."account"."status" <> 'revoked';--> statement-breakpoint
CREATE UNIQUE INDEX "account_email_live_uq" ON "agi"."account" USING btree ("email") WHERE "agi"."account"."status" <> 'revoked';--> statement-breakpoint
CREATE INDEX "audit_event_at_idx" ON "agi"."audit_event" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_open_email_uq" ON "agi"."invitation" USING btree ("email") WHERE "agi"."invitation"."accepted_at" is null and "agi"."invitation"."revoked_at" is null;--> statement-breakpoint
CREATE INDEX "session_activity_account_idx" ON "agi"."session_activity" USING btree ("account_id");