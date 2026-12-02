-- AGI-L0-003: roles, least-privilege grants, defence-in-depth RLS, immutability triggers, seat seed.
-- The web app connects with a LOGIN role that operators make a member of agi_runtime.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agi_runtime') THEN
    CREATE ROLE agi_runtime NOLOGIN;
  END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON SCHEMA agi FROM PUBLIC;
--> statement-breakpoint
-- Supabase API roles must never reach AGI tables (the schema is also not exposed by the Data API).
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA agi FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA agi FROM %I', r);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA agi TO agi_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON agi.account, agi.invitation, agi.session_activity TO agi_runtime;
--> statement-breakpoint
GRANT SELECT, UPDATE ON agi.seat_reservation TO agi_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON agi.audit_event TO agi_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON agi.rate_limit TO agi_runtime;
--> statement-breakpoint
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['account', 'invitation', 'seat_reservation', 'session_activity', 'audit_event', 'rate_limit'] LOOP
    EXECUTE format('ALTER TABLE agi.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY agi_runtime_access ON agi.%I TO agi_runtime USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
--> statement-breakpoint
CREATE FUNCTION agi.forbid_audit_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'agi.audit_event is append-only' USING ERRCODE = 'insufficient_privilege';
END $$;
--> statement-breakpoint
CREATE TRIGGER audit_event_no_update_delete BEFORE UPDATE OR DELETE ON agi.audit_event
  FOR EACH ROW EXECUTE FUNCTION agi.forbid_audit_mutation();
--> statement-breakpoint
CREATE TRIGGER audit_event_no_truncate BEFORE TRUNCATE ON agi.audit_event
  FOR EACH STATEMENT EXECUTE FUNCTION agi.forbid_audit_mutation();
--> statement-breakpoint
-- A session's start (absolute-lifetime anchor) and owner can never change after creation.
CREATE FUNCTION agi.forbid_session_anchor_change() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.started_at <> OLD.started_at OR NEW.account_id <> OLD.account_id OR NEW.session_id <> OLD.session_id THEN
    RAISE EXCEPTION 'session anchor is immutable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.ended_at IS NOT NULL AND NEW.ended_at IS DISTINCT FROM OLD.ended_at THEN
    RAISE EXCEPTION 'ended sessions cannot be reopened' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER session_activity_anchor BEFORE UPDATE ON agi.session_activity
  FOR EACH ROW EXECUTE FUNCTION agi.forbid_session_anchor_change();
--> statement-breakpoint
INSERT INTO agi.seat_reservation (seat_no) VALUES (1), (2), (3) ON CONFLICT DO NOTHING;
