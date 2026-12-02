# AGI-05 — Database Architecture and Data Dictionary

Version 1.0 | 30 November 2026 | Internal — Founder review

Provider-independent logical relational model with a proposed PostgreSQL-compatible type system. This is a design specification, not an executed migration.

Provider-independent logical relational model with a proposed PostgreSQL-compatible type system. This is a design specification, not an executed migration.

Version 1.0  •  30 November 2026  •  Internal founder review

## Architecture and design principles

One private AGI database, independent of the commerce platform; object storage for original evidence, uploads and attachments; job queue and notification outbox for retryable work. Use normalized relations for identity, cardinality, filtering and financial data. JSON is reserved for versioned structured rule expressions, snapshot payloads and provider metadata, validated by application schemas. PostgreSQL-compatible types are proposed, not a hosting/provider commitment.

| Layer | Logical responsibility |
| --- | --- |
| Identity / policy | Invite-only three-account workspace, equal founder roles, scoped service identities, preferences and immutable audit. |
| Source / evidence | Submitted sources, immutable content snapshots, extraction jobs and field claims; conflict resolution. |
| Opportunity core | Organization → opportunity master → program cycle → terms, requirements, benefits, events and assessments. |
| Market intelligence | Investor/startup entities and links, funding transactions, report observations and cited analysis. |
| Operational workflow | Application pipeline, tasks, notes, attachments, bookmarks, searches, notification schedules, delivery and backups. |

## Notation

PK = primary key; FK = foreign key; UQ = unique; NN = not null; ? = nullable; enum = controlled code; uuid = opaque identifier; ts = timestamptz; dec = numeric(20,6), percentages numeric(7,4); json = validated jsonb. Fields are NN unless marked ?. Unless stated, each entity has id uuid PK, created_at ts, updated_at ts; immutable revisions omit updated_at. All FKs indexable. No null-to-zero coercion.

## Contents

2 Relationships and identity  •  3 Sources and ingestion  •  4 Opportunity masters/cycles  •  5 Terms and eligibility  •  6 Profiles and assessments  •  7 Investor/startup  •  8 Reports  •  9 Applications  •  10 Calendar and operations  •  11 Integrity, indexes and migration plan

# 2. Relationships and identity

## Relationship map (cardinalities)

organization 1:N opportunity_master 1:N program_cycle 1:N {benefit, financial_term, eligibility_rule, calendar_event}; cycle N:M category (master categories derived); source 1:N source_snapshot 1:N evidence_claim; cycle N:M snapshot through evidence. Profile_version 1:N assessment; cycle 1:N assessment; assessment 1:N criterion_result. Startup N:M investor via transaction_participant and funding_transaction; startup N:M cycle via participation. Cycle 0:1 application; application 1:N task/status_event/attachment/comment. Event 1:N notification_schedule 1:N delivery_attempt.

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| account | auth_subject text UQ; email text UQ; display_name text; status enum; verified_at ts?; revoked_at ts? | Canonical identity, normalized email; status pending/active/revoked. No password plaintext. |
| invitation | email text; token_hash text UQ; invited_by FK account; expires_at ts; accepted_at ts?; revoked_at ts? | Single use; atomic cap of three active + pending invitations; hash token. |
| account_preference | account_id FK UQ; theme enum; calendar enum; timezone text; channels json; reminder_offsets json | Validate timezone and allowed offsets; default Africa/Addis_Ababa. |
| workspace_setting | key text UQ; value json; version int; updated_by FK account | Validated settings: weights, source cadence, budget. Secrets separate. |
| audit_event | actor_type enum; actor_id uuid?; action text; target_type text; target_id uuid?; at ts; diff json; request_id text? | Append-only; redact secrets; no mutable app endpoints. |
| taxonomy_code | namespace text; code text; label text; active bool; parent_id FK self?; version int | UQ(namespace,code); stable codes, no reuse. |
| country_region | country_code char(2); region_id FK taxonomy_code; mapping_version int | UQ(country_code,region_id,mapping_version); overlapping geographic groups. |
| entity_registry | entity_type enum; entity_id uuid; registered_at ts; deleted_at ts? | Composite PK(entity_type,entity_id); typed references validated in same transaction. |

Scope is single-tenant, but every request must authenticate and authorize resource access. Private notes and credentials are not shared merely because founder roles are equal.

# 3. Sources, evidence and processing

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| source | kind enum; title text; canonical_url text?; scope_url text?; uploader_id FK account; monitoring bool; next_check_at ts?; last_check_at ts?; access_state enum; deleted_at ts? | URL normalization preserves semantic query params; UQ non-null canonical_url per active source. Uploads dedup by hash. |
| source_snapshot | source_id FK; content_hash text; storage_key text; mime text; byte_count bigint; fetched_at ts; source_published_at ts?; http_status int?; etag text?; metadata json | Immutable original artifact; UQ(source_id,content_hash); check event may reference existing hash. |
| source_check | source_id FK; snapshot_id FK?; checked_at ts; result enum; error_code text?; next_check_at ts? | Log unchanged/changed/blocked/failure; retry policy. |
| ingestion_job | requested_by FK?; status enum; kind enum; total int; done int; failed int; idempotency_key text UQ; model text?; error text? | Batch parent; service-triggered job may have no founder. Counters derived/reconciled. |
| ingestion_item | job_id FK; source_id FK; snapshot_id FK?; status enum; attempt int; lease_until ts?; next_run_at ts?; error_code text?; extraction json?; parser_version text? | UQ(job_id,source_id); bounded retry and claim lease; schema validate extraction. |
| evidence_claim | snapshot_id FK; entity_type enum; entity_id uuid; field_path text; value json; locator text; excerpt text?; verification enum; observed_at ts; confidence dec? | Immutable field claim; typed entity reference validated; locator page/row/section/URL anchor. |
| claim_resolution | entity_type enum; entity_id uuid; field_path text; selected_claim_id FK?; manual_value json?; resolution enum; reason text; resolved_by FK?; resolved_at ts | Versioned winner/manual override; conflicting claims kept; exact one selected or manual value, or unresolved. |
| entity_revision | entity_type enum; entity_id uuid; revision int; snapshot json; actor_id FK?; reason text; effective_at ts | UQ(entity_type,entity_id,revision); immutable audit snapshot. |

Polymorphic references require a registry or typed link tables and transactional validation; do not accept unchecked IDs. Original files stay in private object storage; no public bucket URLs.

# 4. Opportunity core and classification

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| organization | name text; normalized_name text; website text?; org_type enum; country_code text?; description text?; credibility enum; verified_at ts?; deleted_at ts? | UQ canonical website where reliable; candidate duplicates by name/country. |
| opportunity_master | organizer_id FK organization; name text; normalized_name text; official_url text?; description text?; recurrence enum; publication enum; deleted_at ts? | One persistent program; UQ organizer + normalized name when identity confirmed. |
| opportunity_org | master_id FK; org_id FK; role enum | Composite UQ(master,org,role); sponsor/partner/operator. |
| program_cycle | master_id FK; cycle_key text; label text; description text?; official_url text?; application_url text?; publication enum; availability enum; verification enum; attendance enum; relocation enum; duration_days int?; selection_process text?; selection_criteria text?; acceptance_rate dec?; application_process text?; last_verified_at ts?; deleted_at ts? | UQ(master,cycle_key); rolling cycle stable; year alone insufficient; terms are cycle-specific. Rate 0–100 if sourced. |
| cycle_category | cycle_id FK; category_id FK taxonomy_code; is_primary bool | UQ(cycle,category); ≤1 primary; categories multi-label. |
| cycle_sector | cycle_id FK; sector_id FK taxonomy_code; match_type enum | UQ(cycle,sector,match_type); target/exclude/preferred. |
| cycle_geography | cycle_id FK; country_code text?; region_id FK?; dimension enum; include bool | Exactly one country or region; dimension applicant/incorporation/residence/operating/location. |
| cycle_document | cycle_id FK; document_type text; mandatory bool?; description text?; link text? | Required application materials and instructions. |
| cycle_source | cycle_id FK; snapshot_id FK; role enum | UQ(cycle,snapshot,role); evidence sources and official terms. |

Archive views derive from availability/publication; preserve old cycles and original terms. Forecasted cycles are flagged through event certainty, not treated as officially open.

# 5. Financial terms, benefits and rule data

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| benefit_package | cycle_id FK; label text; alternative_group text?; conditional bool; conditions text? | Alternative packages not additive; same group mutually exclusive where specified. |
| benefit | package_id FK; type enum; amount_kind enum; amount_min dec?; amount_max dec?; currency char(3)?; unit text?; restriction text?; is_cash bool; evidence_id FK? | Nonnegative range; min ≤ max; currency required for monetary value; pool vs per-recipient explicit. |
| financial_term | cycle_id FK; package_id FK?; mechanism enum; dilution enum; equity_min_pct dec?; equity_max_pct dec?; interest_pct dec?; maturity_months int?; valuation_cap dec?; discount_pct dec?; currency char(3)?; collateral text?; repayment text?; IP_terms text?; exclusivity text?; conditions text? | Separate each instrument; percentage 0–100 where appropriate; rate semantics documented. |
| cycle_cost | cycle_id FK; cost_type enum; amount_min dec?; amount_max dec?; currency char(3)?; obligation enum; coverage enum; detail text? | Required/optional/unknown; covered/self-funded/partial/unknown. |
| fx_rate | base_currency char(3); quote_currency char(3); rate dec; effective_date date; source_id FK; retrieved_at ts | UQ(base,quote,date,source); rate >0; quote units per base unit. Derived amounts use rate ID. |
| eligibility_rule | cycle_id FK; parent_id FK self?; group_operator enum?; dimension enum?; comparator enum?; expected json?; subject_key text?; unit text?; currency char(3)?; mandatory bool; applies_to enum?; evidence_id FK?; parse_status enum | Tree group AND/OR vs typed leaf; no cycles; root mandatory groups; any/all/named founder support; unresolved rules not silently passed. |
| cycle_risk | cycle_id FK; type enum; severity enum; description text; evidence_id FK?; is_estimate bool; mitigation text? | Risk provenance; no claim of fraud without evidence. |

Amounts in original currency are canonical. USD/ETB equivalents derive from versioned FX rates; do not overwrite source currency. Dates, rule predicates and amounts must be validated before auto-publication.

# 6. Company profile and matching

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| company_profile | display_name text; active_version_id FK profile_version? | Single workspace company; active pointer changes atomically. |
| profile_version | company_id FK; version int; authored_by FK; effective_at ts; legal_name text?; registration_status enum; incorporation_country text?; entity_type text?; maturity enum; commercial_stage enum?; funding_stage enum?; company_data json; preferences json; confirmation_state enum | UQ(company,version); immutable once published; JSON typed schemas for full details listed AGI-04. |
| profile_sector | profile_version_id FK; sector_id FK | UQ(version,sector). |
| profile_fact | profile_version_id FK; subject_type enum; subject_key text?; fact_key text; value json?; state enum; unit text?; observed_at ts?; evidence_id FK? | UQ(version,subject_type,subject_key,fact_key) with null-safe key; unknown/withheld/N/A/value distinct. Founder facts scoped. |
| score_rubric | kind enum; version int; weights json; anchors json; confidence_policy json; authored_by FK?; active bool | UQ(kind,version); weights sum 100; one active per kind. |
| assessment | cycle_id FK; profile_version_id FK; cycle_revision_id FK; rubric_id FK; eligibility enum; policy_fit enum; future_fit bool; fit_score dec?; confidence dec; coverage dec; explanation text; evaluated_at ts; stale bool | Historical reproducibility; policy_fit compatible/incompatible/unknown; score 0–100; confidence/coverage 0–1. |
| rule_result | assessment_id FK; rule_id FK; outcome enum; reason text; evidence_id FK?; profile_fact_id FK? | UQ(assessment,rule); pass/fail/unknown/N/A. |
| criterion_result | assessment_id FK; criterion_key text; score dec?; quality dec; rationale text; evidence_ids json | UQ(assessment,criterion); unknown score implies quality 0. |
| assessment_action | assessment_id FK; type enum; action text; prerequisite text?; priority enum | Improvement actions and risks. |
| assessment_override | assessment_id FK; actor_id FK; effective_score dec?; recommendation enum?; reason text; supersedes_id FK?; revoked_at ts? | Original remains; mandatory failures cannot be concealed. |

# 7. Investor and startup intelligence

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| investor | organization_id FK?; name text; type enum; thesis text?; website text?; pitch_method text?; check_min dec?; check_max dec?; currency char(3)?; lead_follow enum; credibility enum; verified_at ts?; deleted_at ts? | Individual or organization; no call required; evidence-based identity resolution. |
| investor_preference | investor_id FK; dimension enum; code text; preference enum; evidence_id FK? | Stages, sectors, geographies, instruments; UQ(investor,dimension,code). |
| investor_contact | investor_id FK; kind enum; value text; public_source_id FK; verified_at ts? | Public professional contact only; no private contact scraping. |
| investor_assessment | investor_id FK; profile_version_id FK; rubric_id FK; score dec?; confidence dec; current_fit enum; future_fit enum; criteria json; rationale text; evaluated_at ts | Separate investor score, evidence and rubric version. |
| startup | name text; website text?; founded_year int?; incorporation_country text?; description text?; product text?; business_model text?; revenue_model text?; operating_status enum; funding_stage enum?; valuation dec?; valuation_currency char(3)?; valuation_asof date?; challenges text?; deleted_at ts? | No inferred valuations; source-backed operating status. |
| startup_attribute | startup_id FK; dimension enum; code text; value json?; evidence_id FK? | Sector, operating country, public founders/roles, expansion data. |
| startup_event | startup_id FK; event_type enum; event_date date?; description text; evidence_id FK? | Milestones, acquisitions, closure, growth, market entry. |
| funding_transaction | startup_id FK; transaction_key text; type enum; stage enum?; status enum; amount dec?; currency char(3)?; announced_date date?; closed_date date?; cycle_id FK?; evidence_id FK? | UQ(startup,transaction_key); one funding event; multiple investor links. |
| transaction_participant | transaction_id FK; investor_id FK; role enum; disclosed_amount dec? | UQ(transaction,investor); do not add participant amounts to round total. |
| startup_participation | startup_id FK; cycle_id FK; outcome enum; evidence_id FK? | UQ(startup,cycle,outcome); alumni/winner/participant/awardee. |

# 8. Research, reports and market metrics

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| funding_report | title text; publisher_id FK organization?; snapshot_id FK; published_on date?; period_start date?; period_end date?; methodology text?; supersedes_id FK?; scope json; report_status enum | Historical report revisions retained; period start ≤ end. |
| metric_observation | report_id FK?; metric_key text; origin enum; period_start date; period_end date; geography_code text?; sector_code text?; stage_code text?; instrument_code text?; value dec?; unit text; currency char(3)?; denominator dec?; sample_size int?; scope json; methodology text; evidence_id FK?; computed_at ts? | Natural unique scope via canonical dimension hash; origin published vs AGI observed vs derived; null not zero. |
| analysis_artifact | kind enum; title text; body text; profile_version_id FK?; model_id text?; prompt_version text?; generated_at ts; limitations text; verification enum | AI summaries, startup lessons/similarity, strategic interpretations and patterns. |
| analysis_evidence | analysis_id FK; evidence_id FK?; observation_id FK?; transaction_id FK?; relevance text? | Exactly one evidence/observation/transaction target; UQ target within analysis. |
| analysis_subject | analysis_id FK; entity_type enum; entity_id uuid | Validated entity registry reference, e.g. startup, investor, report, cycle. |
| assistant_thread | owner_id FK account; title text; visibility enum; deleted_at ts? | Private by default (design baseline); explicit shared setting. |
| assistant_message | thread_id FK; role enum; body text; model_id text?; prompt_version text?; created_at ts; status enum | Immutable history; no secrets; assistant errors explicit. |
| assistant_citation | message_id FK; evidence_id FK?; snapshot_id FK?; locator text? | At least one valid evidence or snapshot; references exact source. |

## Trend integrity

Build month/quarter/year views from observations and unique disclosed transactions. Compare like periods and populations; store rates, denominator, methodology and coverage. AI output is a cited interpretation, not a new verified market statistic. Avoid double-counting overlapping reports, investor participation and alternative packages.

# 9. Application management and collaboration

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| application | cycle_id FK UQ; stage enum; owner_id FK account?; priority enum; submitted_at ts?; result_at ts?; submission_ref text?; result_summary text?; archived_at ts? | Single canonical team pipeline per cycle. Stage transitions recorded. |
| application_status_event | application_id FK; from_stage enum?; to_stage enum; actor_id FK; at ts; reason text? | Immutable; changes atomic with current stage. |
| task | application_id FK; title text; description text?; owner_id FK?; status enum; due_at ts?; completed_at ts? | Task due date may generate internal event; done state consistent. |
| note | author_id FK; entity_type enum; entity_id uuid; visibility enum; body text; deleted_at ts? | Private author-only or shared; registry target validated. |
| comment | application_id FK; author_id FK; body text; deleted_at ts? | Shared discussion, audited edits. |
| file_object | storage_key text UQ; original_name text; mime text; size_bytes bigint; sha256 text; uploader_id FK; scan_state enum; deleted_at ts? | Private storage, allowlist/scan, no execution. |
| attachment | file_id FK; entity_type enum; entity_id uuid; label text? | UQ(file,target); enforce target ACL before download; source file may be reused. |
| bookmark | account_id FK; cycle_id FK | UQ(account,cycle); personal bookmark. |
| saved_search | account_id FK; name text; query json; visibility enum | Validated query schema; no raw SQL. |
| funding_award | application_id FK; amount dec?; currency char(3)?; award_date date?; instrument enum; evidence_id FK?; status enum | Secured funding only with documented award; multi-instrument awards separate. |

## Future entities (not MVP migrations)

Reusable_document, application_answer, approval_request, investor_relationship, relationship_activity and advanced comparison models are reserved for later requirements. Do not build speculative tables until detailed workflows are approved.

# 10. Calendar, notifications and operational state

| Table | Fields (type / key) | Rules and meaning |
| --- | --- | --- |
| calendar_event | cycle_id FK?; application_id FK?; task_id FK?; event_type enum; title text; original_date_text text?; original_calendar enum; original_timezone text?; precision enum; certainty enum; start_at ts?; end_at ts?; local_date date?; revision int; cancelled_at ts?; evidence_id FK? | At least one parent; exact date requires UTC + source timezone; date-only stored without fake timestamp. |
| notification_recipient | account_id FK; channel enum; destination_ref text; verified_at ts?; active bool | UQ(account,channel); Telegram enrollment verifies chat ownership; no plaintext bot token. |
| notification_schedule | event_id FK?; account_id FK; channel enum; kind enum; offset_days int?; send_at ts; event_revision int?; status enum; dedup_key text UQ; payload json | Outbox; cancel stale schedules on event revision; non-event alerts permitted. |
| delivery_attempt | schedule_id FK; attempt_no int; attempted_at ts; result enum; provider_ref text?; error_code text?; retry_at ts? | UQ(schedule,attempt_no); distinguish delivery accepted vs confirmed. |
| in_app_notification | schedule_id FK UQ; account_id FK; title text; body text; read_at ts? | Recipient-only read; no private sensitive content in external channels. |
| ai_usage | job_id FK?; account_id FK?; provider text; model text; input_tokens bigint; output_tokens bigint; cost_estimate dec; currency char(3); request_id text UQ; occurred_at ts | Meter each request, reserve estimated cost before work; reconcile actual usage. |
| backup_run | kind enum; status enum; started_at ts; finished_at ts?; encrypted_storage_ref text?; checksum text?; restore_test_at ts?; error_code text? | Daily/weekly/manual; protect restore artifacts and record restore drills. |
| merge_candidate | entity_type enum; left_id uuid; right_id uuid; similarity dec?; reason text; status enum; resolved_by FK? | Canonical ordered pair UQ; manual decision or safe exact match; preserve aliases. |
| entity_alias | entity_type enum; old_id uuid; canonical_id uuid; merge_id FK merge_candidate? | UQ(entity_type,old_id); no alias cycles; preserve original evidence. |
| budget_reservation | request_key text UQ; period_key text; amount dec; currency char(3); status enum; expires_at ts; usage_id FK ai_usage? | Atomic reserve/release/reconcile against configured ceiling; no paid overage. |

# 11. Integrity, indexing and migration plan

## Integrity and performance

- FKs restrict deletes on history/evidence; use soft deletion and audited restore; hard deletion requires explicit retention decision and safe dependency cleanup. Junctions use composite unique constraints and cascade only when purging the parent intentionally.
- Indexes: cycle(master_id,cycle_key), cycle(availability,publication), cycle_category(category_id,cycle_id), calendar_event(start_at,local_date), assessment(cycle_id,evaluated_at DESC), application(stage,owner_id), source(next_check_at), ingestion_item(status,next_run_at), notification_schedule(status,send_at), transaction(startup_id,announced_date), observations(metric_key,period_start). Index FK columns and partial active/queued rows.
- Search: normalized names, text search over authorized records, trigram similarity optional; enforce ACL before ranking results. Use cursor pagination. Index JSON paths only for stable query needs; do not index private note content into shared search.
- Transactions: reserve invitation seats; publish extraction and evidence together; merge with alias/revision trail; update event revision + cancel/create reminders atomically; claim jobs by lease and retry with idempotency keys; reserve AI budget before external request.

## Storage and recovery

Keep original files immutable by content hash; use signed short-lived URLs or authorized streaming; object metadata in DB. Encrypt backups and validate checksums; independent weekly storage plus daily provider backup where feasible. Restore database and referenced object files together; do not treat DB-only dump as complete recovery.

## Migration and validation sequence

M1 identity/taxonomy → M2 sources/evidence and object metadata → M3 organization/master/cycle and terms → M4 profile/rules/assessments → M5 calendar/applications/notifications → M6 investor/startup/report/assistant → M7 monitoring/indexes/backups. Seed 20 category codes, enum vocabularies, score rubric and initial profile, using synthetic test data only. Validate FK integrity, numeric bounds, null semantics, cycles, concurrent dedup, private-note isolation, query plan at 1,000+ records and recovery. No SQL migration or live database was executed; physical schema, provider-specific RLS/auth, storage limits and exact JSON schemas require AGI-15–18 implementation review.
