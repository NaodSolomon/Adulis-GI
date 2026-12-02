-- AGI-L1-001: Level 1 core intelligence schema (manual library). SQL-first (D-39).
-- Principles: stable UUIDs; unknown = NULL (never 0/false/''); exact numerics for money and percentages; original
-- currency and date precision preserved; recurring programs = master + distinct cycles; archive instead of delete;
-- optimistic concurrency via `version`; typed foreign keys instead of polymorphic references (exactly-one checks);
-- DB-maintained, immutable revision history.

-- ---------- Enumerations ----------
CREATE TYPE agi.org_type AS ENUM ('company', 'investor_firm', 'government', 'ngo', 'university', 'development_institution', 'accelerator_operator', 'media', 'other', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.recurrence AS ENUM ('one_time', 'recurring', 'rolling', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.cycle_status AS ENUM ('upcoming', 'open', 'closed', 'rolling', 'cancelled', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.verification_state AS ENUM ('unverified', 'partially_verified', 'verified', 'disputed');
--> statement-breakpoint
CREATE TYPE agi.priority AS ENUM ('high', 'medium', 'low', 'none');
--> statement-breakpoint
CREATE TYPE agi.attendance AS ENUM ('remote', 'in_person', 'hybrid', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.relocation AS ENUM ('required', 'optional', 'not_required', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.eligibility_state AS ENUM ('eligible', 'conditionally_eligible', 'ineligible', 'future_eligible', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.geo_dimension AS ENUM ('applicant', 'incorporation', 'residence', 'operating', 'program_location');
--> statement-breakpoint
CREATE TYPE agi.benefit_kind AS ENUM ('grant', 'equity_investment', 'loan', 'prize', 'in_kind', 'services', 'technology_credits', 'other');
--> statement-breakpoint
CREATE TYPE agi.amount_kind AS ENUM ('exact', 'range', 'up_to', 'pool', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.funding_mechanism AS ENUM ('none', 'equity', 'safe', 'convertible_note', 'loan', 'revenue_share', 'grant', 'other', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.requirement_dimension AS ENUM ('stage', 'geography', 'sector', 'founder', 'legal', 'revenue', 'team', 'product', 'other');
--> statement-breakpoint
CREATE TYPE agi.date_precision AS ENUM ('exact', 'date', 'month', 'year', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.event_kind AS ENUM ('opening', 'deadline', 'internal_deadline', 'interview', 'pitch', 'result', 'program_start', 'program_end', 'other');
--> statement-breakpoint
CREATE TYPE agi.investor_type AS ENUM ('venture_capital', 'angel', 'angel_network', 'corporate_vc', 'family_office', 'impact_fund', 'development_finance', 'government_fund', 'accelerator_fund', 'other', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.preference_dimension AS ENUM ('stage', 'sector', 'geography', 'instrument');
--> statement-breakpoint
CREATE TYPE agi.preference AS ENUM ('preferred', 'accepted', 'excluded');
--> statement-breakpoint
CREATE TYPE agi.contact_kind AS ENUM ('email', 'website', 'pitch_form', 'linkedin', 'phone', 'other');
--> statement-breakpoint
CREATE TYPE agi.relevance AS ENUM ('high', 'medium', 'low', 'not_relevant', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.operating_status AS ENUM ('active', 'inactive', 'acquired', 'shut_down', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.funding_stage AS ENUM ('idea', 'pre_seed', 'seed', 'series_a', 'series_b', 'series_c_plus', 'growth', 'public', 'not_applicable', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.startup_event_kind AS ENUM ('founded', 'launch', 'expansion', 'acquisition', 'pivot', 'award', 'accelerator', 'inactive', 'shutdown', 'other');
--> statement-breakpoint
CREATE TYPE agi.transaction_kind AS ENUM ('equity', 'grant', 'debt', 'convertible', 'prize', 'other', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.transaction_status AS ENUM ('announced', 'closed', 'reported', 'cancelled', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.amount_basis AS ENUM ('standalone', 'incremental', 'cumulative', 'target', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.participant_role AS ENUM ('lead', 'participant', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.participation_outcome AS ENUM ('applicant', 'participant', 'finalist', 'winner', 'awardee', 'alumni', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.report_status AS ENUM ('current', 'superseded', 'retracted');
--> statement-breakpoint
CREATE TYPE agi.source_kind AS ENUM ('url', 'text', 'document', 'other');
--> statement-breakpoint
CREATE TYPE agi.registration_status AS ENUM ('registered', 'in_progress', 'not_started', 'unknown');
--> statement-breakpoint
CREATE TYPE agi.application_status AS ENUM ('shortlisted', 'preparing', 'ready', 'submitted', 'interview', 'accepted', 'rejected', 'withdrawn', 'declined');
--> statement-breakpoint
CREATE TYPE agi.note_visibility AS ENUM ('private', 'shared');
--> statement-breakpoint

-- ---------- Shared triggers ----------
CREATE FUNCTION agi.forbid_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;
--> statement-breakpoint
-- Optimistic concurrency: every update increments `version`; callers update WHERE version = expected.
CREATE FUNCTION agi.bump_version() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.created_at <> OLD.created_at OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'identity columns are immutable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  NEW.version := OLD.version + 1;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TABLE agi.record_revision (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  version integer NOT NULL,
  snapshot jsonb NOT NULL,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id, version)
);
--> statement-breakpoint
CREATE TRIGGER record_revision_append_only BEFORE UPDATE OR DELETE ON agi.record_revision FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
-- Written by the database itself (SECURITY DEFINER), so the runtime role can read but never forge history.
CREATE FUNCTION agi.capture_revision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, agi AS $$
BEGIN
  INSERT INTO agi.record_revision (entity_type, entity_id, version, snapshot, changed_by)
  VALUES (TG_TABLE_NAME, NEW.id, NEW.version, to_jsonb(NEW), COALESCE(NEW.updated_by, NEW.created_by));
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION agi.capture_revision() FROM PUBLIC;
--> statement-breakpoint

-- ---------- Reference data ----------
CREATE TABLE agi.category (
  code text PRIMARY KEY CHECK (code ~ '^CAT-[0-9]{2}$'),
  name text NOT NULL UNIQUE,
  sort_order smallint NOT NULL UNIQUE
);
--> statement-breakpoint
INSERT INTO agi.category (code, name, sort_order) VALUES
  ('CAT-01', 'Accelerator', 1), ('CAT-02', 'Incubator', 2), ('CAT-03', 'Grant', 3), ('CAT-04', 'Startup competition', 4),
  ('CAT-05', 'Venture capital', 5), ('CAT-06', 'Angel investors', 6), ('CAT-07', 'Funding campaign', 7), ('CAT-08', 'Crowdfunding', 8),
  ('CAT-09', 'Government funding', 9), ('CAT-10', 'NGO funding', 10), ('CAT-11', 'Corporate innovation', 11),
  ('CAT-12', 'International development', 12), ('CAT-13', 'Startup fellowship', 13), ('CAT-14', 'Startup exhibition', 14),
  ('CAT-15', 'Technology credits', 15), ('CAT-16', 'Startup loan', 16), ('CAT-17', 'Strategic partnership', 17),
  ('CAT-18', 'Research & innovation', 18), ('CAT-19', 'Founder scholarship', 19), ('CAT-20', 'International expansion', 20);
--> statement-breakpoint

-- ---------- Organizations, opportunities, cycles ----------
CREATE TABLE agi.organization (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  normalized_name text GENERATED ALWAYS AS (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) STORED,
  org_type agi.org_type NOT NULL DEFAULT 'unknown',
  website text CHECK (website IS NULL OR website ~* '^https?://'),
  country_code char(2) CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  description text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL))
);
--> statement-breakpoint
CREATE INDEX organization_name_idx ON agi.organization (normalized_name);
--> statement-breakpoint
CREATE TABLE agi.opportunity_master (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid REFERENCES agi.organization(id),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  normalized_name text GENERATED ALWAYS AS (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) STORED,
  official_url text CHECK (official_url IS NULL OR official_url ~* '^https?://'),
  description text,
  recurrence agi.recurrence NOT NULL DEFAULT 'unknown',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL))
);
--> statement-breakpoint
CREATE INDEX opportunity_master_name_idx ON agi.opportunity_master (normalized_name);
--> statement-breakpoint
CREATE INDEX opportunity_master_organizer_idx ON agi.opportunity_master (organizer_id);
--> statement-breakpoint
CREATE TABLE agi.program_cycle (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  master_id uuid NOT NULL REFERENCES agi.opportunity_master(id),
  cycle_label text NOT NULL CHECK (length(btrim(cycle_label)) BETWEEN 1 AND 120),
  status agi.cycle_status NOT NULL DEFAULT 'unknown',
  verification agi.verification_state NOT NULL DEFAULT 'unverified',
  priority agi.priority NOT NULL DEFAULT 'none',
  eligibility agi.eligibility_state NOT NULL DEFAULT 'unknown',
  attendance agi.attendance NOT NULL DEFAULT 'unknown',
  relocation agi.relocation NOT NULL DEFAULT 'unknown',
  application_url text CHECK (application_url IS NULL OR application_url ~* '^https?://'),
  official_url text CHECK (official_url IS NULL OR official_url ~* '^https?://'),
  duration_days integer CHECK (duration_days IS NULL OR duration_days > 0),
  summary text,
  eligibility_notes text,
  participation_requirements text,
  selection_process text,
  needs_research boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  -- A newly discovered application period is a NEW cycle; existing cycles keep their identity and history.
  UNIQUE (master_id, cycle_label)
);
--> statement-breakpoint
CREATE INDEX program_cycle_status_idx ON agi.program_cycle (status, priority) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE TABLE agi.cycle_category (
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  category_code text NOT NULL REFERENCES agi.category(code),
  is_primary boolean NOT NULL DEFAULT false,
  PRIMARY KEY (cycle_id, category_code)
);
--> statement-breakpoint
CREATE UNIQUE INDEX cycle_category_one_primary ON agi.cycle_category (cycle_id) WHERE is_primary;
--> statement-breakpoint
CREATE INDEX cycle_category_code_idx ON agi.cycle_category (category_code);
--> statement-breakpoint
CREATE TABLE agi.cycle_geography (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  dimension agi.geo_dimension NOT NULL,
  country_code char(2) CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  region text,
  include boolean NOT NULL DEFAULT true,
  CHECK (num_nonnulls(country_code, region) = 1)
);
--> statement-breakpoint
CREATE INDEX cycle_geography_cycle_idx ON agi.cycle_geography (cycle_id);
--> statement-breakpoint
CREATE INDEX cycle_geography_country_idx ON agi.cycle_geography (country_code);
--> statement-breakpoint
CREATE TABLE agi.benefit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  kind agi.benefit_kind NOT NULL,
  amount_kind agi.amount_kind NOT NULL DEFAULT 'unknown',
  amount_min numeric(18, 2) CHECK (amount_min IS NULL OR amount_min >= 0),
  amount_max numeric(18, 2) CHECK (amount_max IS NULL OR amount_max >= 0),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  description text,
  CHECK (amount_min IS NULL OR amount_max IS NULL OR amount_min <= amount_max),
  CHECK ((amount_min IS NULL AND amount_max IS NULL) OR currency IS NOT NULL),
  CHECK (amount_kind <> 'unknown' OR (amount_min IS NULL AND amount_max IS NULL))
);
--> statement-breakpoint
CREATE INDEX benefit_cycle_idx ON agi.benefit (cycle_id);
--> statement-breakpoint
CREATE TABLE agi.financial_term (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  mechanism agi.funding_mechanism NOT NULL DEFAULT 'unknown',
  equity_min_pct numeric(7, 4) CHECK (equity_min_pct IS NULL OR equity_min_pct BETWEEN 0 AND 100),
  equity_max_pct numeric(7, 4) CHECK (equity_max_pct IS NULL OR equity_max_pct BETWEEN 0 AND 100),
  interest_pct numeric(7, 4) CHECK (interest_pct IS NULL OR interest_pct BETWEEN 0 AND 100),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  conditions text,
  CHECK (equity_min_pct IS NULL OR equity_max_pct IS NULL OR equity_min_pct <= equity_max_pct)
);
--> statement-breakpoint
CREATE INDEX financial_term_cycle_idx ON agi.financial_term (cycle_id);
--> statement-breakpoint
CREATE TABLE agi.eligibility_item (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  dimension agi.requirement_dimension NOT NULL DEFAULT 'other',
  description text NOT NULL CHECK (length(btrim(description)) > 0),
  mandatory boolean -- NULL = unknown whether mandatory
);
--> statement-breakpoint
CREATE INDEX eligibility_item_cycle_idx ON agi.eligibility_item (cycle_id);
--> statement-breakpoint

-- ---------- Investors and startups ----------
CREATE TABLE agi.investor (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  normalized_name text GENERATED ALWAYS AS (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) STORED,
  investor_type agi.investor_type NOT NULL DEFAULT 'unknown',
  organization_id uuid REFERENCES agi.organization(id),
  thesis text,
  website text CHECK (website IS NULL OR website ~* '^https?://'),
  check_min numeric(18, 2) CHECK (check_min IS NULL OR check_min >= 0),
  check_max numeric(18, 2) CHECK (check_max IS NULL OR check_max >= 0),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CHECK (check_min IS NULL OR check_max IS NULL OR check_min <= check_max),
  CHECK ((check_min IS NULL AND check_max IS NULL) OR currency IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX investor_name_idx ON agi.investor (normalized_name);
--> statement-breakpoint
CREATE TABLE agi.investor_preference (
  investor_id uuid NOT NULL REFERENCES agi.investor(id),
  dimension agi.preference_dimension NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 80),
  preference agi.preference NOT NULL DEFAULT 'preferred',
  PRIMARY KEY (investor_id, dimension, code)
);
--> statement-breakpoint
CREATE TABLE agi.investor_contact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investor_id uuid NOT NULL REFERENCES agi.investor(id),
  kind agi.contact_kind NOT NULL,
  value text NOT NULL CHECK (length(btrim(value)) BETWEEN 1 AND 500),
  is_official_channel boolean NOT NULL DEFAULT false
);
--> statement-breakpoint
CREATE INDEX investor_contact_investor_idx ON agi.investor_contact (investor_id);
--> statement-breakpoint
CREATE TABLE agi.investor_assessment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investor_id uuid NOT NULL REFERENCES agi.investor(id),
  assessed_by uuid NOT NULL REFERENCES agi.account(id),
  relevance agi.relevance NOT NULL,
  rationale text,
  assessed_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TRIGGER investor_assessment_append_only BEFORE UPDATE OR DELETE ON agi.investor_assessment FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
CREATE TABLE agi.startup (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  normalized_name text GENERATED ALWAYS AS (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) STORED,
  website text CHECK (website IS NULL OR website ~* '^https?://'),
  founded_year smallint CHECK (founded_year IS NULL OR founded_year BETWEEN 1800 AND 2200),
  country_code char(2) CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  sector text,
  description text,
  business_model text,
  operating_status agi.operating_status NOT NULL DEFAULT 'unknown',
  funding_stage agi.funding_stage NOT NULL DEFAULT 'unknown',
  relevance agi.relevance NOT NULL DEFAULT 'unknown',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL))
);
--> statement-breakpoint
CREATE INDEX startup_name_idx ON agi.startup (normalized_name);
--> statement-breakpoint
CREATE TABLE agi.startup_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id uuid NOT NULL REFERENCES agi.startup(id),
  kind agi.startup_event_kind NOT NULL,
  event_date date,
  date_precision agi.date_precision NOT NULL DEFAULT 'unknown',
  description text,
  CHECK ((date_precision = 'unknown') = (event_date IS NULL)),
  CHECK (date_precision <> 'exact')
);
--> statement-breakpoint
CREATE INDEX startup_event_startup_idx ON agi.startup_event (startup_id);
--> statement-breakpoint
-- One row per economic funding event, never one per participating investor.
CREATE TABLE agi.funding_transaction (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  startup_id uuid NOT NULL REFERENCES agi.startup(id),
  kind agi.transaction_kind NOT NULL DEFAULT 'unknown',
  stage agi.funding_stage NOT NULL DEFAULT 'unknown',
  status agi.transaction_status NOT NULL DEFAULT 'unknown',
  amount numeric(18, 2) CHECK (amount IS NULL OR amount >= 0),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  amount_basis agi.amount_basis NOT NULL DEFAULT 'unknown',
  announced_on date,
  date_precision agi.date_precision NOT NULL DEFAULT 'unknown',
  cycle_id uuid REFERENCES agi.program_cycle(id),
  supersedes_id uuid REFERENCES agi.funding_transaction(id),
  description text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CHECK (amount IS NULL OR currency IS NOT NULL),
  CHECK ((date_precision = 'unknown') = (announced_on IS NULL)),
  CHECK (date_precision <> 'exact'),
  CHECK (supersedes_id IS NULL OR supersedes_id <> id)
);
--> statement-breakpoint
CREATE INDEX funding_transaction_startup_idx ON agi.funding_transaction (startup_id);
--> statement-breakpoint
CREATE TABLE agi.transaction_participant (
  transaction_id uuid NOT NULL REFERENCES agi.funding_transaction(id),
  investor_id uuid NOT NULL REFERENCES agi.investor(id),
  role agi.participant_role NOT NULL DEFAULT 'unknown',
  disclosed_amount numeric(18, 2) CHECK (disclosed_amount IS NULL OR disclosed_amount >= 0),
  PRIMARY KEY (transaction_id, investor_id)
);
--> statement-breakpoint
CREATE INDEX transaction_participant_investor_idx ON agi.transaction_participant (investor_id);
--> statement-breakpoint
CREATE TABLE agi.startup_participation (
  startup_id uuid NOT NULL REFERENCES agi.startup(id),
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  outcome agi.participation_outcome NOT NULL DEFAULT 'unknown',
  PRIMARY KEY (startup_id, cycle_id, outcome)
);
--> statement-breakpoint

-- ---------- Funding reports ----------
CREATE TABLE agi.funding_report (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  publisher_id uuid REFERENCES agi.organization(id),
  published_on date,
  period_start date,
  period_end date,
  methodology text,
  url text CHECK (url IS NULL OR url ~* '^https?://'),
  report_status agi.report_status NOT NULL DEFAULT 'current',
  supersedes_id uuid REFERENCES agi.funding_report(id),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CHECK (period_start IS NULL OR period_end IS NULL OR period_start <= period_end),
  CHECK (supersedes_id IS NULL OR supersedes_id <> id)
);
--> statement-breakpoint
-- Statistics as PUBLISHED by the report (externally reported). Database-derived figures are never stored here.
CREATE TABLE agi.report_statistic (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES agi.funding_report(id),
  metric text NOT NULL CHECK (length(btrim(metric)) BETWEEN 1 AND 200),
  value numeric(24, 4),
  unit text NOT NULL,
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  period_start date,
  period_end date,
  scope text,
  CHECK (period_start IS NULL OR period_end IS NULL OR period_start <= period_end)
);
--> statement-breakpoint
CREATE INDEX report_statistic_report_idx ON agi.report_statistic (report_id);
--> statement-breakpoint

-- ---------- Knowledge sources and evidence ----------
CREATE TABLE agi.knowledge_source (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind agi.source_kind NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  url text CHECK (url IS NULL OR url ~* '^https?://'),
  publisher text,
  verification agi.verification_state NOT NULL DEFAULT 'unverified',
  current_revision integer NOT NULL DEFAULT 1,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CHECK (kind <> 'url' OR url IS NOT NULL)
);
--> statement-breakpoint
-- Immutable content revisions: a changed source never erases what an earlier revision said.
CREATE TABLE agi.source_revision (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES agi.knowledge_source(id),
  revision integer NOT NULL CHECK (revision >= 1),
  content_text text,
  content_sha256 text CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[0-9a-f]{64}$'),
  observed_on date,
  note text,
  created_by uuid REFERENCES agi.account(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, revision)
);
--> statement-breakpoint
CREATE TRIGGER source_revision_append_only BEFORE UPDATE OR DELETE ON agi.source_revision FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
-- Evidence links one source revision to exactly ONE record (typed foreign keys, no polymorphic id).
CREATE TABLE agi.evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES agi.knowledge_source(id),
  source_revision_id uuid REFERENCES agi.source_revision(id),
  excerpt text,
  locator text,
  observed_on date,
  verification agi.verification_state NOT NULL DEFAULT 'unverified',
  cycle_id uuid REFERENCES agi.program_cycle(id),
  master_id uuid REFERENCES agi.opportunity_master(id),
  organization_id uuid REFERENCES agi.organization(id),
  investor_id uuid REFERENCES agi.investor(id),
  startup_id uuid REFERENCES agi.startup(id),
  transaction_id uuid REFERENCES agi.funding_transaction(id),
  report_id uuid REFERENCES agi.funding_report(id),
  created_by uuid REFERENCES agi.account(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  CHECK (num_nonnulls(cycle_id, master_id, organization_id, investor_id, startup_id, transaction_id, report_id) = 1)
);
--> statement-breakpoint
CREATE INDEX evidence_source_idx ON agi.evidence (source_id);
--> statement-breakpoint
CREATE INDEX evidence_cycle_idx ON agi.evidence (cycle_id) WHERE cycle_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX evidence_investor_idx ON agi.evidence (investor_id) WHERE investor_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX evidence_startup_idx ON agi.evidence (startup_id) WHERE startup_id IS NOT NULL;
--> statement-breakpoint

-- ---------- Company profile (versioned) ----------
CREATE TABLE agi.profile_version (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL UNIQUE CHECK (version >= 1),
  legal_name text,
  registration_status agi.registration_status NOT NULL DEFAULT 'unknown',
  incorporation_country char(2) CHECK (incorporation_country IS NULL OR incorporation_country ~ '^[A-Z]{2}$'),
  funding_stage agi.funding_stage NOT NULL DEFAULT 'unknown',
  sectors text[] NOT NULL DEFAULT '{}',
  description text,
  authored_by uuid NOT NULL REFERENCES agi.account(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TRIGGER profile_version_append_only BEFORE UPDATE OR DELETE ON agi.profile_version FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
CREATE TABLE agi.company_profile (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  active_version_id uuid REFERENCES agi.profile_version(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
INSERT INTO agi.company_profile (id) VALUES (1);
--> statement-breakpoint

-- ---------- Applications and calendar ----------
CREATE TABLE agi.application (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL UNIQUE REFERENCES agi.program_cycle(id),
  status agi.application_status NOT NULL DEFAULT 'shortlisted',
  assignee_id uuid REFERENCES agi.account(id),
  internal_deadline date,
  notes text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL))
);
--> statement-breakpoint
CREATE TABLE agi.application_status_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES agi.application(id),
  from_status agi.application_status,
  to_status agi.application_status NOT NULL,
  actor_id uuid NOT NULL REFERENCES agi.account(id),
  reason text,
  at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TRIGGER application_status_event_append_only BEFORE UPDATE OR DELETE ON agi.application_status_event FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
CREATE INDEX application_status_event_app_idx ON agi.application_status_event (application_id, at);
--> statement-breakpoint
-- An explicit submission record: a shortlisted or recommended opportunity is never "submitted".
CREATE TABLE agi.application_submission (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES agi.application(id),
  submitted_on date NOT NULL,
  reference text,
  recorded_by uuid NOT NULL REFERENCES agi.account(id),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TRIGGER application_submission_append_only BEFORE UPDATE OR DELETE ON agi.application_submission FOR EACH ROW EXECUTE FUNCTION agi.forbid_mutation();
--> statement-breakpoint
-- Calendar events keep original precision and timezone; a date-only deadline never gets an invented time.
CREATE TABLE agi.calendar_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid REFERENCES agi.program_cycle(id),
  application_id uuid REFERENCES agi.application(id),
  kind agi.event_kind NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  date_precision agi.date_precision NOT NULL,
  starts_at timestamptz,
  event_date date,
  event_year smallint CHECK (event_year IS NULL OR event_year BETWEEN 1900 AND 2200),
  event_month smallint CHECK (event_month IS NULL OR event_month BETWEEN 1 AND 12),
  source_timezone text,
  is_official boolean NOT NULL DEFAULT true,
  note text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CHECK (num_nonnulls(cycle_id, application_id) <= 1),
  CHECK (
    (date_precision = 'exact' AND starts_at IS NOT NULL AND source_timezone IS NOT NULL AND event_date IS NULL AND event_year IS NULL AND event_month IS NULL) OR
    (date_precision = 'date' AND event_date IS NOT NULL AND starts_at IS NULL AND event_year IS NULL AND event_month IS NULL) OR
    (date_precision = 'month' AND event_year IS NOT NULL AND event_month IS NOT NULL AND starts_at IS NULL AND event_date IS NULL) OR
    (date_precision = 'year' AND event_year IS NOT NULL AND event_month IS NULL AND starts_at IS NULL AND event_date IS NULL) OR
    (date_precision = 'unknown' AND starts_at IS NULL AND event_date IS NULL AND event_year IS NULL AND event_month IS NULL)
  ),
  CHECK (kind <> 'internal_deadline' OR NOT is_official)
);
--> statement-breakpoint
CREATE INDEX calendar_event_date_idx ON agi.calendar_event (event_date) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX calendar_event_starts_idx ON agi.calendar_event (starts_at) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX calendar_event_cycle_idx ON agi.calendar_event (cycle_id);
--> statement-breakpoint

-- ---------- Notes and watchlist ----------
CREATE TABLE agi.note (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES agi.account(id),
  visibility agi.note_visibility NOT NULL DEFAULT 'private',
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 20000),
  cycle_id uuid REFERENCES agi.program_cycle(id),
  master_id uuid REFERENCES agi.opportunity_master(id),
  organization_id uuid REFERENCES agi.organization(id),
  investor_id uuid REFERENCES agi.investor(id),
  startup_id uuid REFERENCES agi.startup(id),
  report_id uuid REFERENCES agi.funding_report(id),
  source_id uuid REFERENCES agi.knowledge_source(id),
  application_id uuid REFERENCES agi.application(id),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES agi.account(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES agi.account(id),
  archived_at timestamptz,
  archived_by uuid REFERENCES agi.account(id),
  CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CHECK (created_by IS NULL OR created_by = author_id),
  CHECK (num_nonnulls(cycle_id, master_id, organization_id, investor_id, startup_id, report_id, source_id, application_id) = 1)
);
--> statement-breakpoint
CREATE INDEX note_cycle_idx ON agi.note (cycle_id) WHERE cycle_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX note_author_idx ON agi.note (author_id);
--> statement-breakpoint
CREATE TABLE agi.watchlist_entry (
  account_id uuid NOT NULL REFERENCES agi.account(id),
  cycle_id uuid NOT NULL REFERENCES agi.program_cycle(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, cycle_id)
);
--> statement-breakpoint

-- ---------- Version bump + revision capture on versioned records ----------
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['organization', 'opportunity_master', 'program_cycle', 'investor', 'startup', 'funding_transaction',
                           'funding_report', 'knowledge_source', 'application', 'calendar_event', 'note'] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON agi.%I FOR EACH ROW EXECUTE FUNCTION agi.bump_version()', t || '_version', t);
  END LOOP;
  -- Notes are deliberately excluded: record_revision is readable by every founder, and private note text must not leak.
  FOREACH t IN ARRAY ARRAY['organization', 'opportunity_master', 'program_cycle', 'investor', 'startup', 'funding_transaction',
                           'funding_report', 'knowledge_source', 'application', 'calendar_event'] LOOP
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE ON agi.%I FOR EACH ROW EXECUTE FUNCTION agi.capture_revision()', t || '_revision', t);
  END LOOP;
END $$;
--> statement-breakpoint

-- ---------- Grants (no DELETE on records: archive instead) ----------
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['organization', 'opportunity_master', 'program_cycle', 'investor', 'startup', 'funding_transaction',
                           'funding_report', 'knowledge_source', 'application', 'calendar_event', 'note', 'benefit', 'financial_term',
                           'eligibility_item', 'investor_contact', 'startup_event', 'report_statistic', 'evidence', 'company_profile'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON agi.%I TO agi_runtime', t);
  END LOOP;
  -- Set-membership tables are edited by replacing rows.
  FOREACH t IN ARRAY ARRAY['cycle_category', 'cycle_geography', 'investor_preference', 'transaction_participant', 'startup_participation', 'watchlist_entry'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, DELETE ON agi.%I TO agi_runtime', t);
  END LOOP;
  -- Append-only history.
  FOREACH t IN ARRAY ARRAY['source_revision', 'investor_assessment', 'profile_version', 'application_status_event', 'application_submission'] LOOP
    EXECUTE format('GRANT SELECT, INSERT ON agi.%I TO agi_runtime', t);
  END LOOP;
  EXECUTE 'GRANT SELECT ON agi.record_revision, agi.category TO agi_runtime';
  -- Benefit/term/eligibility/contact/event/statistic rows may be removed while editing their parent.
  FOREACH t IN ARRAY ARRAY['benefit', 'financial_term', 'eligibility_item', 'investor_contact', 'startup_event', 'report_statistic'] LOOP
    EXECUTE format('GRANT DELETE ON agi.%I TO agi_runtime', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- Supabase API roles never reach these tables (schema already private to agi_runtime).
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA agi FROM %I', r);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint

-- ---------- Row-level security ----------
-- All Level 1 tables: RLS on, full access for agi_runtime (defence in depth), EXCEPT notes and watchlist,
-- which are scoped to the acting founder set per transaction with set_config('agi.account_id', …, true).
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['category', 'organization', 'opportunity_master', 'program_cycle', 'cycle_category', 'cycle_geography', 'benefit',
                           'financial_term', 'eligibility_item', 'investor', 'investor_preference', 'investor_contact', 'investor_assessment',
                           'startup', 'startup_event', 'funding_transaction', 'transaction_participant', 'startup_participation',
                           'funding_report', 'report_statistic', 'knowledge_source', 'source_revision', 'evidence', 'profile_version',
                           'company_profile', 'application', 'application_status_event', 'application_submission', 'calendar_event',
                           'record_revision'] LOOP
    EXECUTE format('ALTER TABLE agi.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY agi_runtime_access ON agi.%I TO agi_runtime USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE agi.note ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE agi.note FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY note_read ON agi.note FOR SELECT TO agi_runtime
  USING (visibility = 'shared' OR author_id = nullif(current_setting('agi.account_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY note_insert ON agi.note FOR INSERT TO agi_runtime
  WITH CHECK (author_id = nullif(current_setting('agi.account_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY note_update ON agi.note FOR UPDATE TO agi_runtime
  USING (author_id = nullif(current_setting('agi.account_id', true), '')::uuid)
  WITH CHECK (author_id = nullif(current_setting('agi.account_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE agi.watchlist_entry ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE agi.watchlist_entry FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY watchlist_owner ON agi.watchlist_entry TO agi_runtime
  USING (account_id = nullif(current_setting('agi.account_id', true), '')::uuid)
  WITH CHECK (account_id = nullif(current_setting('agi.account_id', true), '')::uuid);
