-- AGI-L1-006: structured startup-stage eligibility and indexes for the opportunity filters. Additive only.
-- An empty list means the stages are not stated (unknown), never "all stages".
ALTER TABLE agi.program_cycle ADD COLUMN eligible_stages agi.funding_stage[] NOT NULL DEFAULT '{}';
--> statement-breakpoint
CREATE INDEX program_cycle_stages_idx ON agi.program_cycle USING gin (eligible_stages);
--> statement-breakpoint
CREATE INDEX program_cycle_assessment_idx ON agi.program_cycle (eligibility, verification, attendance) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX program_cycle_updated_idx ON agi.program_cycle (updated_at DESC, id) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX benefit_kind_idx ON agi.benefit (kind, cycle_id);
--> statement-breakpoint
CREATE INDEX financial_term_mechanism_idx ON agi.financial_term (mechanism, cycle_id);
--> statement-breakpoint
CREATE INDEX calendar_event_cycle_kind_idx ON agi.calendar_event (cycle_id, kind) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX application_status_idx ON agi.application (status) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX watchlist_entry_cycle_idx ON agi.watchlist_entry (cycle_id);
