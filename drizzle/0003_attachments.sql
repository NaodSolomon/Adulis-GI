-- AGI-L1-005: private source attachments (D-22, D-23). File bytes live in a private object-storage bucket; this table
-- holds only metadata. Storage keys are generated server-side and never contain the user's file name.
CREATE TYPE agi.attachment_state AS ENUM ('pending', 'available', 'rejected', 'removed');
--> statement-breakpoint
CREATE TABLE agi.attachment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES agi.knowledge_source(id),
  source_revision_id uuid REFERENCES agi.source_revision(id),
  file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 120 AND file_name !~ '[/\\[:cntrl:]]' AND file_name !~ '^\.'),
  media_type text NOT NULL CHECK (media_type IN (
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
  declared_size bigint NOT NULL CHECK (declared_size BETWEEN 1 AND 10485760),
  size_bytes bigint CHECK (size_bytes BETWEEN 1 AND 10485760),
  sha256 text CHECK (sha256 IS NULL OR sha256 ~ '^[0-9a-f]{64}$'),
  storage_key text NOT NULL UNIQUE CHECK (storage_key ~ '^sources/[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  state agi.attachment_state NOT NULL DEFAULT 'pending',
  rejection_reason text,
  created_by uuid NOT NULL REFERENCES agi.account(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  removed_at timestamptz,
  removed_by uuid REFERENCES agi.account(id),
  CHECK (state <> 'available' OR (size_bytes IS NOT NULL AND sha256 IS NOT NULL AND source_revision_id IS NOT NULL AND completed_at IS NOT NULL)),
  CHECK ((state = 'removed') = (removed_at IS NOT NULL AND removed_by IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX attachment_source_idx ON agi.attachment (source_id);
--> statement-breakpoint
CREATE INDEX attachment_state_idx ON agi.attachment (state, created_at);
--> statement-breakpoint
-- Identity, size and hash never change once written; only the lifecycle columns move forward.
CREATE FUNCTION agi.attachment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.source_id <> OLD.source_id OR NEW.storage_key <> OLD.storage_key OR NEW.file_name <> OLD.file_name
     OR NEW.media_type <> OLD.media_type OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'attachment identity columns are immutable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.state IN ('rejected', 'removed') OR (OLD.state = 'available' AND NEW.state NOT IN ('available', 'removed'))
     OR (OLD.state = 'available' AND (NEW.sha256 IS DISTINCT FROM OLD.sha256 OR NEW.size_bytes IS DISTINCT FROM OLD.size_bytes)) THEN
    RAISE EXCEPTION 'attachment state transition not allowed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER attachment_guard BEFORE UPDATE ON agi.attachment FOR EACH ROW EXECUTE FUNCTION agi.attachment_guard();
--> statement-breakpoint
CREATE TRIGGER attachment_no_delete BEFORE DELETE ON agi.attachment FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON agi.attachment TO agi_runtime;
--> statement-breakpoint
ALTER TABLE agi.attachment ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY agi_runtime_access ON agi.attachment TO agi_runtime USING (true) WITH CHECK (true);
--> statement-breakpoint
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON agi.attachment FROM %I', r);
    END IF;
  END LOOP;
END $$;
