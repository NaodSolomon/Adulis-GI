# AGI-12 — Startup Intelligence Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Purpose and release boundary

Startup Intelligence is AGI's evidence-backed learning library. Its purpose is to study how startups develop products, secure capital, participate in programs, expand, fail or exit, and to identify transferable lessons for Adulis. It implements founder decisions 14.1–14.8 and STU-01–04 in AGI-02. All sectors and geographies are accepted, with priority given to social commerce, e-commerce and consumer technology. No automatic external discovery is authorized.

| Capability | Release |
| --- | --- |
| Startup directory and complete profiles | MVP; successful, failed, inactive, acquired, closed and unknown status. |
| Fundraising history, milestones and participation | MVP; links to investors, organizations and canonical program cycles. |
| Similarity and strategic lessons for Adulis | MVP; cited comparative attributes, source-backed observations, limitations and hypotheses. |
| Cross-startup pattern analysis | MVP, basic; computed sample counts and AI interpretation with bias controls. |
| Advanced comparison workspace | Future (STU-04); multi-company matrix, cohorts, time alignment and advanced analytics. |
| Predictive funding success / causal diagnosis | Not an MVP promise; no unsupported prediction or deterministic explanation of success or failure. |

The system must preserve information about unsuccessful businesses to reduce survivorship bias. An active company can have raised no disclosed funding; an acquired company may still operate; a closure announcement does not establish its cause. A company with a similar product is not necessarily a suitable benchmark for valuation, traction or fundraising probability.

## Key workflows

Founder uploads an English report, startup announcement or program alumni directory. AGI extracts profiles, attributes, participation and funding events, links existing identities, records evidence, publishes valid claims, and updates search. A founder reviews the startup, compares its sourced attributes to the current Adulis profile and asks AI for potential lessons. If the source lacks critical facts, the answer must identify the gap. Historical facts remain accessible after subsequent edits.

## Contents

2 Profile model; 3 Funding and participation; 4 Ingestion and verification; 5 Similarity, patterns and lessons; 6 UI and future comparisons; 7 Acceptance and schema reconciliation.

# 2. Startup identity and profile model

| Group | Required fields / concepts |
| --- | --- |
| Identity | Canonical name, aliases, official domain, description, founding year, incorporation country, operating countries, public founders and roles. |
| Commercial | Industry labels, business model, revenue model, product, target customers/market, maturity at dated observation when known. |
| Growth | Launch and product milestones, revenue/traction only as publicly disclosed with period/unit, expansion, partnerships, market entry. |
| Financing | Funding stage, unique transactions, instrument, grants, prizes, debt, accelerators and competitions, investors, disclosed valuation with as-of date/currency. |
| Status | Active, inactive, acquired, shut_down, failed, unknown; dated evidence; acquisition event and acquirer; challenges and reported causes of failure separately. |
| Research | Case studies, documents, source revisions, verification, limitations, last reviewed and internal notes. |
| Adulis analysis | Similarities, differences, unknowns, applicable lessons, potential actions, caveats, current profile version. |

Use AGI-05 `startup`, `startup_attribute`, `startup_event`, `funding_transaction`, `transaction_participant`, `startup_participation`, `analysis_artifact`, `analysis_evidence`, `analysis_subject`. A startup is a persistent business identity; product names and rebrands are aliases if evidence supports continuity. Similar names in different countries are not enough to merge. A parent and acquired subsidiary remain distinct unless legally the same entity. Use explicit links and dated status rather than overwriting history.

## Status and facts

Status is an evidence-supported current label plus history of status events. When acquisition and continued operation coexist, display acquisition as a separate event and operational continuity as an explicit fact; do not infer closure. `failed` is applied only when supported by source and defined context (e.g., insolvency or documented business failure), not just failed fundraising. Unknown and stale labels remain visible; an unavailable website does not prove shutdown. Founder biographies use public professional facts only. No private demographic inference. Valuation must include type (pre/post/unspecified), event date, currency and source when available. Do not derive valuation from a funding amount unless the exact disclosed terms support a transparent calculation; mark derived values.

# 3. Funding events, participants and program links

| Object | Rules |
| --- | --- |
| Funding transaction | One identifiable startup financing event; type per AGI-03; announced/closed dates, stage at event, amount, currency, status and evidence. Keep announced and closed state changes under same transaction. |
| Investor participant | Many investors per transaction; lead/follow/unknown; disclosed allocation only, with currency and evidence; no equal-split assumption. |
| Program participation | Link actual cohort/cycle and outcome (participant/alumnus/winner/awardee); unknown cycle stays unresolved until evidence supports it. |
| Non-cash benefits | Link program participation and documented benefit; do not count credits or mentorship as investment capital. |
| Growth event | Date precision, milestone type, metric and unit if given, source and uncertainty. |
| Acquisition / closure | Separate event; acquirer link if available, price only if disclosed, continuity/closure evidence; do not classify acquisition proceeds as fundraising. |

Use stable round identity: official event ID if available, otherwise a reviewed combination of company, event dates, stage, instrument and source context. A press release reprinted by multiple publishers is one event, not multiple financings. A top-up/extension must link to original round and specify whether disclosed amount is additional or cumulative; unresolved cases excluded from exact totals. Grant won at a competition is one award even if both the prize and participation appear in a report. An announced target or fundraising goal is not funds secured. Record commitments separately from completed funding.

Illustrative fixture: a startup raises $1m seed from A and B, later closes the same round and is listed as alumni of Program X. One transaction, two participants, one participation; total known round value remains $1m. If only A's $200k allocation is disclosed, B's allocation is unknown; do not assign $800k to B by subtraction unless the source establishes there are exactly two allocations and no other ambiguity.

Use original currency and stored AGI-03 FX conventions. Unknown is not zero. Historical comparisons use stage and geography at event, not today's company status. Funding history distinguishes announced, closed, cancelled, target, and undisclosed where supported; exact status vocabulary reconciled with AGI-05 and AGI-13 before migrations.

# 4. Ingestion, verification and coverage

All approved source input types follow AGI-06. An alumni list can establish participation, not necessarily funding; an investment announcement can establish transaction, not operating status today. Source references include snapshot, locator, extraction version, evidence type, effective date and last verification. Claim conflicts preserve both values; current canonical facts use authority and effective date, not simple last-write-wins.

| Field | Appropriate evidence / limitation |
| --- | --- |
| Founding / location | Official company history or registration evidence if supplied; separate founding, incorporation, HQ and operating markets. |
| Funding / investors | Company, investor or program announcement and credible reports; reconcile announcements versus close. |
| Traction / revenue | Exact disclosed number, period, metric definition and scope; distinguish estimates, claims and audited figures. |
| Product / model | Company descriptions, case studies; retain dated model pivots; no extrapolation from a screenshot alone. |
| Challenges / failure | Dated attributed explanations or documented events; avoid attributing cause without evidence. |
| Valuation | Explicit disclosed valuation, date, type and currency; no invented market value. |

Prioritization is a research filter, not an exclusion rule: highlight commerce-related profiles and African/Ethiopian examples when relevant, allow all sectors, and report dataset composition. Founder can tag research themes without changing taxonomy. Weekly source check updates only changed facts; create new events for changes in status, geography or maturity; never replace stage-at-funding with current stage. Archive retains linked transactions and historical analyses; trash hides ordinary views and requires explicit restore. Merge review preserves aliases, links, evidence and old ID redirects; dedup transactional boundaries are shared with investor ingestion.

Pattern summaries must state the observed population (e.g., “12 AGI profiles with known seed-stage data”), denominator, missingness and selection method. Founder-supplied materials may overrepresent winners, English-language press, public rounds and accessible sources. Do not claim dataset representativeness, national success rates or causal effects. Explicitly encourage inclusion of closed, failed and unfunded cases when legitimate evidence is supplied.

# 5. Similarity and strategic learning engine

Compare startup attributes at a relevant point in time against the confirmed current Adulis profile. For historical fundraising comparisons, use the startup's pre-event facts; do not compare post-funding revenue with Adulis's pre-MVP status without label. No default numerical similarity score is required by approved scope; use an explainable attribute matrix instead. A future validated scoring rubric may be introduced separately.

| Dimension | Comparison output |
| --- | --- |
| Sector and product | Shared taxonomy or documented product mechanism; difference and source. |
| Customer / business model | Marketplace, B2B/B2C, revenue mechanics where known; distinguish model from execution. |
| Maturity / stage | Comparable stage at relevant date, current stage separately. |
| Geography / market | Country, market conditions, regulatory and purchasing differences; avoid treating Africa as uniform. |
| Traction / team | Only confirmed comparable metric definitions, period and public team facts; unknown excluded. |
| Funding path | Instrument, stage, program/investor fit, milestone sequence; not proof of acceptance likelihood. |

P07 consumes authorized evidence IDs, typed dated facts, current profile version and analysis question. It returns: comparison rows (`dimension`, `adulis_fact_ref`, `startup_evidence_ref`, `relation` shared/different/unknown, `as_of`, `rationale`); findings with evidence; limitations; proposed lessons (`hypothesis`, `applicability`, `counterexample_or_risk`, `next_action`, `evidence_ids`). Validate references, date consistency and private-note scope; reject unsupported claim, or save as unverified interpretation with explicit caveat. Persist model/prompt version and inputs in AGI-05 analysis structures. Profile or material evidence change marks output stale. AI may not amend canonical facts.

Example (synthetic): several commerce startups obtained seed funding after reporting early merchant adoption. This suggests Adulis could prepare a merchant traction measurement plan before seed outreach. It does not establish that adoption caused funding or that every investor requires the same metric. Alternative explanations include founder experience, market timing and selection bias. A useful next action is to compare documented investor requirements with Adulis's own confirmed milestones, not to copy a valuation or revenue target.

# 6. Interfaces and user experience

| Screen | Behavior |
| --- | --- |
| Startup directory | Search name, product, sector; filters for geography, stage, operating status, funding instrument, accelerator participation, relevance, verification and date. Related sectors highlighted; all-sector results retained. |
| Profile overview | Identity, dated status, industry, model, country, product, known funding and valuation facts; show unknown/unverified distinctly. |
| Funding timeline | Chronological unique events; announced vs closed; original currency and dated conversions, participants, sources. |
| Programs & investors | Linked canonical profiles and cycles; unmatched references in resolution queue. |
| Growth & challenges | Dated events, pivot, acquisition, closure, documented challenges; source-backed and attributed. |
| Lessons for Adulis | Compare matrix, evidence, hypotheses, limitations, actionable research; generate/reassess and view prior versions. |
| Evidence / history | Original snapshot, field locator, conflicts, manual edit and revision list. |

Proposed endpoints: GET/POST /startups; GET/PATCH /startups/{id}; nested /events, /transactions, /participations, /analyses; POST /startups/{id}/analyse; shared merge and evidence actions. Use cursor pagination, typed filters, revision checks and per-request authorization. Analysis uses job queue and returns job ID; canonical edits are transactional, linked entities validated. No AI call required for ordinary search, profile editing, portfolio or timeline. Global search and assistant honor private notes. No general exports in MVP.

## Future comparison workspace (STU-04)

Allow founder-selected companies and Adulis in a side-by-side grid, choose stage/date alignment, filter comparable measures, show sources and missing cells, and optionally save comparative cohorts. Keep results linked to versioned facts so changes can be reproduced. Advanced cohort analytics and predictive models require separate approval, documented sampling, enough data, metric normalization and validation. Do not implement a ranking of startup quality based on funding amount alone. Basic single-startup comparison and learning content remain MVP.

# 7. Acceptance and schema reconciliation

| Test / trace | Required fixture and expected result |
| --- | --- |
| SI-01 / STU-01 | Commerce and unrelated startups, closed and acquired profiles all searchable; no inference from dead website. |
| SI-02 / STU-02 | Two articles + close announcement produce one round; investor count does not multiply capital. |
| SI-03 / STU-02 | Program alumnus with no award amount not counted as funded; ambiguous cohort flagged. |
| SI-04 / STU-01,ING-06 | Conflicting founding date and updated operating state retain evidence and event history. |
| SI-05 / STU-03 | Historical maturity compared at funding date; unknown Adulis revenue not assumed zero. |
| SI-06 / STU-03,TRN-02 | Selected winners-only sample yields scoped observation and survivorship warning; no causal claim. |
| SI-07 / AI-01,AUTH-03 | Fabricated citation rejected; private notes excluded from other founders' analyses; stale lessons visible. |
| SI-08 / STU-04 | Advanced comparison not required in MVP; basic profile-based comparison operates with missing data. |

AGI-05 reconciliation: propose aliases and acquisition/parent relations with evidence; dated startup attributes (effective start/end, observed_at, precision, unit, source); event date precision and status-change history; funding transaction status/amount kind, reported vs incremental/cumulative relationship, stage and geography at event; participant disclosed currency and evidence; participation unresolved external reference if cycle unknown; valuation type; analysis artifact input revision manifest, staleness and typed P07 output. Keep all new links in registry and shared provenance infrastructure. Preserve funding/participation uniqueness after merges and restore. Migration tests must demonstrate no orphaned investor or cycle references.

The comparison matrix, extension schema and status vocabulary are proposed engineering choices. No actual startups, valuations, financial history or success rates were independently researched for this specification. Release requires supplied source fixtures, human review of AI learning output, transaction reconciliation, privacy and replay tests.
