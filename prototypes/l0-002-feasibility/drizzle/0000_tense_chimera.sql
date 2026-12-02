CREATE TYPE "public"."seat_state" AS ENUM('available', 'pending', 'active');--> statement-breakpoint
CREATE TABLE "audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"detail" jsonb
);
--> statement-breakpoint
CREATE TABLE "directory_entity" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"profile" text,
	"size_hint" integer
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"source_url" text NOT NULL,
	"excerpt" text,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"email" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "invitation_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "note" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_seat" smallint NOT NULL,
	"target_id" uuid NOT NULL,
	"body" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunity_master" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"organization" text,
	"categories" text[] NOT NULL,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "program_cycle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"master_id" uuid NOT NULL,
	"cycle_label" text NOT NULL,
	"deadline_date" date,
	"deadline_precision" text DEFAULT 'unknown' NOT NULL,
	"amount" numeric(18, 2),
	"currency" text,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "seat_reservation" (
	"seat_no" smallint PRIMARY KEY NOT NULL,
	"state" "seat_state" DEFAULT 'available' NOT NULL,
	"invitation_id" uuid,
	"expires_at" timestamp with time zone,
	CONSTRAINT "seat_reservation_invitation_id_unique" UNIQUE("invitation_id"),
	CONSTRAINT "seat_no_range" CHECK ("seat_reservation"."seat_no" between 1 and 3)
);
--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_cycle_id_program_cycle_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."program_cycle"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_cycle" ADD CONSTRAINT "program_cycle_master_id_opportunity_master_id_fk" FOREIGN KEY ("master_id") REFERENCES "public"."opportunity_master"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seat_reservation" ADD CONSTRAINT "seat_reservation_invitation_id_invitation_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."invitation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "directory_entity_kind_name_idx" ON "directory_entity" USING btree ("kind","name");--> statement-breakpoint
CREATE INDEX "evidence_cycle_idx" ON "evidence" USING btree ("cycle_id");--> statement-breakpoint
CREATE INDEX "opportunity_master_title_idx" ON "opportunity_master" USING btree ("title");--> statement-breakpoint
CREATE INDEX "program_cycle_master_idx" ON "program_cycle" USING btree ("master_id");--> statement-breakpoint
CREATE INDEX "program_cycle_deadline_idx" ON "program_cycle" USING btree ("deadline_date");