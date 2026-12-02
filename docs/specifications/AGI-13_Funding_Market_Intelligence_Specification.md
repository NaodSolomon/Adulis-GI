# AGI-13 — Funding Market Intelligence Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Purpose, scope and authority

Funding Market Intelligence converts founder-provided reports and structured records into a research workspace for understanding the financing environment. It implements decisions 15.1–15.8, TRN-01–02 and MET-01, using AGI-03 taxonomy, AGI-05 data model, AGI-06 ingestion, AGI-07 P08 and linked investor/startup intelligence. All observations must be traceable to scope, methodology, period and evidence. AGI is not a comprehensive market-data vendor: the absence of an investment from the knowledge base does not establish that it did not occur.

| Included in MVP | Deferred / excluded |
| --- | --- |
| Historical report library and source revisions | Autonomous discovery and paid data subscriptions |
| Global, regional, country, sector, stage and instrument trends | Predictive investment-market models and advanced forecasting |
| Monthly, quarterly and annual views | Statistical inference without appropriate sampling |
| Comparable period and segment comparisons | General user-facing PDF/CSV/Excel/JSON exports |
| Observed funding, investor activity, disclosed deal sizes and outcomes | Automated external publication or investment decisions |
| Cited AI summaries, preference changes and strategic recommendations | Market-wide claims derived solely from AGI's incomplete records |

## Analytical principles

Every chart, table and interpretation must identify whether figures originate from an external published report, a deterministic calculation from that report, or AGI's own observed dataset. Do not combine those populations into a single series. Retain raw report and versioned extraction separately. Convert currency only with documented rates and dates, distinguish gross funding and net proceeds where disclosed, and never estimate missing amounts as zero. The dashboard's potential opportunities and Adulis's actual awards are distinct from startup-market funding metrics.

## Contents

2 Metric taxonomy and definitions; 3 Report ingestion and observation contract; 4 Aggregation and comparison; 5 Investor trends and AI analysis; 6 UX and report lifecycle; 7 Acceptance and reconciliation.

# 2. Metric taxonomy and analytical coverage

Required dimensions: world, Africa, East Africa, Ethiopia and every other supported region/country; social commerce, e-commerce, consumer technology and all other sectors; maturity/funding stage; investor type; equity, convertible, grant, prize, debt, crowdfunding and other instruments. Maintain AGI-03 versioned geography and sector mappings. Overlapping geographies and multi-label sectors are not additive partitions.

| Metric | Definition and restrictions |
| --- | --- |
| Disclosed funding total | Sum amounts of unique qualifying financing events with known amount; separate closed vs announced and instrument, period basis and currency. Not total market funding unless the report supports that scope. |
| Deal count | Count distinct qualifying transaction IDs; disclose inclusion of deals with unknown amounts. Exclude targets, cancellations and duplicate extensions. |
| Mean / median investment | Mean and median of comparable known transaction amounts in common currency; n known and n total shown. Median is not median of subgroup medians. |
| Non-dilutive funding | Grant/prize and other verified non-dilutive cash instruments; exclude loans from grant subtotal; show debt separately. |
| Equity / equity-linked funding | Distinguish equity rounds and convertibles; no assumed conversion or dilution. |
| Investor activity | Distinct investors and participant-linked deals within scope; count co-invested deal once in overall deal totals. |
| Accelerator participation | Distinct startup-cycle pairs with evidenced participation; awards and participation separate; no acceptance rate without applicant denominator. |
| Startup outcomes | Counts by dated observed operating status; success/failure rate only for a defined cohort with follow-up and denominator. |
| Emerging sectors | Changes in comparable deal count/amount or share; explicitly label sparse or noncomparable evidence. |

## Published statistics vs AGI observations

A report can supply metrics not computable from AGI records (e.g., survey-based market estimates or national funding totals). Preserve the publisher's definition and data collection period. The platform may calculate growth or normalized shares only from compatible inputs; derived observations reference parent observations and formula. Market report totals are never added to transaction-level sums. No external source is automatically treated as complete simply because it is published.

# 3. Report ingestion and metric observation contract

AGI-06 accepts English PDFs, spreadsheets, URLs, pasted reports and screenshots. Retain immutable source snapshot, publisher, original publication and reporting dates, revision relation, report methodology, geographic/industry/stage scope, coverage, inclusion/exclusion criteria, currency basis, notes and extraction status. Distinguish a new release covering a new period from a revision to an older period. If report date is unknown, do not use ingestion date as reporting period.

| Observation element | Required contract |
| --- | --- |
| Identity | Metric key, origin (`published_report`, `AGI_observed`, `derived_from_published`), report/version or data-run ID, canonical dimension hash. |
| Time | Period start/end, grain month/quarter/year/custom, date basis announced/closed/published/as-of as applicable, date precision. |
| Population | Geography role and code, sector taxonomy/version, stage, instrument, investor type, filters, inclusion/exclusion and source coverage. |
| Value | Decimal or null, unit (count, currency, percent, etc.), original currency, amount basis; status known/undisclosed/suppressed/unknown/not applicable. |
| Comparability | Methodology signature, denominator and sample size, known amount count, missing count, FX source/rate/date if converted; estimated flag and uncertainty. |
| Evidence | Snapshot and locator, report source, parent metric references for derived data, calculation version and dataset revision. |

Validate period ordering, nonnegative counts, valid currency, matching units, denominator and percentage conventions, no double-counting parent/child categories, and precise decimal parsing (e.g., thousands/millions). AI extracts and explains but cannot invent an observation or perform authoritative arithmetic. Founder-selected corrections remain auditable. Low-confidence OCR values and ambiguous tables require flagged claims, not verified totals. Repeated report upload with same hash links existing snapshot; a revised report supersedes selected observations without destroying history. Preserve methodology text even if the chart is inaccessible. Unsupported source gives manual entry with locator and provenance.

# 4. Aggregation, comparisons and data quality rules

For each deterministic AGI run select a frozen revision set, origin, date basis, period, dimension filters and amount basis. Deduplicate transaction IDs, resolve cumulative/extension conflicts, filter known applicable state, choose event-time geography and stage, and exclude unresolved amounts from monetary totals. Store count of excluded records, reason and coverage. Group into month/quarter/year buckets based on event date; a year-only event may enter annual bucket but not an arbitrary month. Never combine a full year with year-to-date without showing period mismatch.

| Calculation | Rule |
| --- | --- |
| Sum, average | Sum unique known comparable amounts; mean = sum/n_known. If n_known=0, return N/A, not zero. |
| Median | Sort comparable known amounts; middle value or mean of two middle values. Preserve sample count. |
| Growth | (current − previous)/previous × 100; previous must be positive and comparable; zero or missing base → N/A. Show absolute change as alternative. |
| Share | segment / compatible total × 100; overlapping sector labels or geographies cannot form additive shares. Denominator >0. |
| Coverage | known amount count / qualifying event count; source coverage and sampling limitations shown separately. |
| Currency | Original values stored; historical event rate for AGI transactions by documented policy; preserve publisher conversion methodology. No invented rate; show native-currency grouping if conversion unavailable. |

Synthetic example: three qualifying closed USD rounds ($100k, $300k, undisclosed) give total disclosed $400k, 3 deals, mean $200k, median $200k, amount coverage 2/3. A co-investor does not create a fourth deal. A published report's $900k total covering a different sample is displayed separately. If a comparable prior period had $250k disclosed, observed growth is 60%, conditional on coverage and methodology; it is not market-wide growth.

Comparison gate: match origin, population, date basis, period length, instrument, unit, exchange-rate convention and methodology version. If not comparable, show side-by-side with warning; disable computed change or ranking. Prefer mutually exclusive categories for stacked charts. Use line charts for time series, bars for category comparison and accessible data tables; gaps are gaps, not interpolated zeros. Show low-sample warnings with proposed n<5 threshold, not a claim of statistical significance.

# 5. Investor preference shifts and AI interpretation

Investor preferences are dated claims (thesis, stage, sector, geography, check range, instrument). A preference change may be documented directly by an investor's revised mandate or observed as a shift in AGI's linked deal composition. These are different evidence types. Never infer a change in stated mandate solely from one new deal. For observed behavior, use unique investor-deal links, comparable periods, known stages and defined investor population. Show entrants/exits, sample changes, unknown stage counts and limitations. Do not rank investor preferences using undisclosed allocation as zero.

## P08 analysis contract

Inputs: question, authorized published and computed observations, evidence IDs, scope, methodology signatures, period and coverage, confirmed Adulis profile version and optional prior report revision. Numeric findings must reference existing metric IDs, not model-generated amounts. Output: `findings` (claim, metric IDs, evidence IDs, comparison basis); `limitations` (population, missingness, contradictions); `implications` (hypothesis, relevant profile fact, risks); `actions` (proposed next step, precondition, source). Code validates references, arithmetic values, access, and origin consistency. Save versioned `analysis_artifact` with input manifest, model and prompt version, evidence links and generated date. Regenerate only when requested or meaningful input changes within budget.

Example: a supplied report documents a larger share of funding going to revenue-generating startups in two comparable periods. AGI may suggest validating Adulis's future traction metrics and targeting pre-MVP-friendly programs now. It must not claim all investors require revenue, invent current Adulis revenue, or recommend an arbitrary valuation. Distinguish reported statistic, deterministic derivation, AI interpretation and founder decision.

## Review and monitoring

Weekly source check flags revised reports, new published cycles and unavailable sources. Existing analyses become stale when a referenced observation is superseded, corrected or deleted; keep historical view with visible as-of date. AI unavailable/budget paused: original reports, metrics and deterministic charts remain usable; manual interpretation allowed. No uncited recommendations presented as fact. Research assistant may query AGI observations but must return scope and sources or abstain.

# 6. User experience and report lifecycle

| View | Required controls and content |
| --- | --- |
| Funding Trends overview | Origin selector, time period/grain, region, sector, stage, instrument and metric; source coverage banner; total, deal count, median, missing data. |
| Trend and segment charts | Month/quarter/year; line/bar views, tooltip with exact value/unit/period, accessible data table, no mixed-origin series by default. |
| Segment comparison | Compare compatible countries/regions, sectors and stages; show definitions, currency and methodology; warn when overlapping. |
| Investor activity | Deal participation, changes in observed behavior vs documented thesis; link investor profiles and source dates. |
| Historical report library | Publisher, title, coverage, published date, period, verification, revisions; filter/sort and open protected original. |
| Report detail | Extracted observations, source locator, conflicting claims, corrections, prior versions and cited summary. |
| Strategic interpretation | Findings, caveats, implications, next actions, evidence and date; generate/reassess button and budget status. |

Provisional API: GET/POST /funding-reports; GET/PATCH /funding-reports/{id}; GET /funding-reports/{id}/observations; POST /observations/{id}/resolve; GET /market/metrics?origin=&period=&grain=&filters=; POST /market/compute (bounded async run); GET /market/runs/{id}; POST /market/analyse. Typed filter schemas and cursor limits apply; metric result includes scope, methodology, coverage and provenance. No arbitrary SQL or user-generated formulas run on the server. Authorization applies to snapshots and all linked notes. Cache only authenticated scoped deterministic results by revision, not private assistant output in shared CDN.

MVP provides on-screen weekly opportunity summaries and monthly/quarterly/annual funding trend views; no scheduled market-report PDF generation. Historical data remains accessible after newer reports. Archive/tombstone semantics preserve evidence and historical run reproducibility; a report withdrawn by publisher is labeled and excluded from default current views pending review.

# 7. Acceptance and database reconciliation

| Test / trace | Fixture and expected result |
| --- | --- |
| FM-01 / TRN-01 | Three rounds, one unknown amount and two co-investors yield 3 deals and correct known sum/mean/median. |
| FM-02 / TRN-01 | Published market estimate and AGI observed figures remain separate; no summed mixed population. |
| FM-03 / TRN-01 | Prior zero, incompatible currency or overlapping segments disable percent change/additive share; gaps visible. |
| FM-04 / TRN-02 | New report revision preserves previous observations and invalidates dependent current analysis. |
| FM-05 / TRN-02 | Documented thesis change distinguished from observed portfolio behavior; sample composition disclosed. |
| FM-06 / AI-01 | P08 unsupported numeric claim rejected; scoped interpretation with cited metric IDs retained. |
| FM-07 / NFR-02,04 | Deterministic chart works with AI disabled; filter query tested at representative record volume. |
| FM-08 / AUTH-04 | Protected report download and notes denied after revocation; no general export endpoint. |

AGI-05 reconciliation: extend `metric_observation` with value state, date basis, grain, amount basis, methodology signature, FX provenance, coverage counts, estimate flag, dimension mapping version and calculation/run references. Add proposed `metric_run` (input revision manifest, filter hash, algorithm version, status, counts, generated_at) and observation-parent link for reproducibility. `funding_report` needs revision status and scope details; `analysis_artifact` needs input version, staleness and typed findings. Reconcile AGI-11/12 transaction identity, dated attributes and investor preference effective dates before migration. Exact aggregation definitions, small-sample warning, endpoint names and extensions are proposed engineering choices. No market dataset, charts from real funding figures or live calculations have been produced here; numeric examples are synthetic. Release requires reconciliation against representative supplied reports, golden calculations and human review of comparability and AI conclusions.
