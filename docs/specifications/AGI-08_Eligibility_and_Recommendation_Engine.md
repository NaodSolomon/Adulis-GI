# AGI-08 — Eligibility and Recommendation Engine

Version 1.0 | 30 November 2026 | Internal — Founder review

## Purpose and authoritative inputs

Translate AGI-04's company profile and scoring contract into a reproducible decision engine. Implement AGI-02 MAT-01–04, INV-02 and MET-01; use AGI-03 vocabulary and AGI-05 assessment relations. Eligibility, policy fit, strategic relevance, confidence, verification and availability remain independent. The engine gives decision support, not legal or investment advice.

| Dimension | Output |
| --- | --- |
| Organizer eligibility | eligible / conditionally_eligible / ineligible / insufficient_information |
| Adulis policy | compatible / incompatible / unknown; accelerator equity ceiling applied separately |
| Future eligibility | Boolean plus milestone, evidence and reason; current status unchanged |
| Strategic relevance | Numeric 0–100 or unscored, weighted across approved criteria |
| Assessment confidence | 0–1 evidence quality; coverage 0–1; neither a probability of acceptance |
| Verification and availability | Derived separately from source/cycle state, not from fit |
| Recommendation | Default recommended, investigation/conditional, future/watch, low fit or unavailable; rationale and actions |

## Inputs and sequence

Use immutable cycle revision, typed eligibility rule tree, active profile version, rubric version, selected claims and as-of evaluation time. Evaluate mandatory gates, then internal policy, then optional criterion evidence, score and confidence; derive recommendation and actions; persist all inputs/results. AI may suggest ratings or parse rules (AGI-07), never bypass hard gates. Manual entry and rule checks remain available without AI.

## Contents

2 Rule evaluation · 3 Policy and future eligibility · 4 Score and confidence · 5 Recommendations and overrides · 6 Worked cases and lifecycle · 7 Interfaces, tests and gates

# 2. Typed mandatory rule evaluation

| Rule family | Examples and semantics |
| --- | --- |
| Stage / product | Allowed maturity stages or minimum maturity on agreed ordered scale; commercial/funding stages separate. |
| Geography / legal | Applicant incorporation, residence, nationality, market or attendance location; never conflate dimensions. |
| Finance | Revenue over stated period, disclosed previous funding, min/max thresholds, currency and rate date required for comparison. |
| Founder / team | Any/all/named founder predicates; role, age at cutoff, education, team size or background only if required; missing facts unknown. |
| Innovation / impact | Patent, IP, technology, sector, certification or impact evidence; no inference from broad industry tag. |
| Documents / timing | Registration proof, required docs and relevant as-of date; distinguish application-time vs program-start obligations. |

Proposed comparator whitelist: eq, neq, in, not_in, gte, gt, lte, lt, range_inclusive, contains_any, contains_all, exists, date_before/date_after; typed values only, no executable expressions. Group nodes use AND/OR; applicable mandatory roots implicitly AND. Validate tree acyclic, node shapes, units, currency, subject and evidence. Unknown/withheld facts and conflicting applicable claims yield unknown. N/A means documented non-applicability, not failure to find evidence. Quantified founder evaluation uses known population: any pass → pass; all fail and population complete → fail; otherwise unknown. For all: any fail → fail; all pass and complete → pass; otherwise unknown.

## Three-valued evaluation and precedence

Exclude documented N/A children; empty applicable group without explicit no-restriction evidence is unknown. AND: fail if any fail, else unknown if any unknown, else pass. OR: pass if any pass, fail if all fail, else unknown. A known failed mandatory gate is ineligible unless source explicitly permits remediation by a feasible cutoff. Represent permitted remediation as a conditional outcome at decision layer (raw result remains fail with condition). If no definitive failure but unresolved mandatory fact → insufficient_information. If all hard gates pass except documented remediable conditions → conditionally_eligible. Otherwise eligible only if all applicable gates pass and source coverage establishes mandatory terms. Never infer absence of conditions from an incomplete extract. Store rule_result with evidence/profile fact references and reason.

# 3. Policy compatibility, future fit and risk

| Policy item | Treatment |
| --- | --- |
| Accelerator mandatory equity ≤15% | Compatible with ceiling if disclosed fixed or max within limit; other terms still evaluated. |
| Mandatory equity >15% | Incompatible, independent of organizer eligibility; exclude from default recommendations. |
| Equity range crosses 15% | Unknown/conditional consideration only if negotiation or qualifying alternative documented; no assumed favorable offer. |
| Equity not disclosed | Unknown; obtain terms before recommendation; no assumption of equity-free. |
| Equity outside accelerator category | Evaluate terms, but do not apply 15% universal VC ceiling without approval. |
| Debt / no minimum funding | Debt permitted; no minimum award hard gate. Assess burden, interest, collateral, terms and usefulness. |
| Travel / relocation | Willingness approved; consider feasibility and coverage, not automatic exclusion. Mandatory location eligibility still evaluated. |

If multiple mutually exclusive benefit packages exist, evaluate eligibility/policy per feasible package and explain which package qualifies; do not average terms or treat alternatives as additive. If no known compatible route exists, mark unknown or incompatible based on evidence. Policy check should cover other approved constraints; missing debt capacity is a risk/unknown, not automatic consent.

Future fit: map each failed/unknown gate to a dated or undated milestone (registration, MVP, revenue, market entry, documents). Set future_fit only where evidence supports a plausible resolvable prerequisite; no prediction of actual qualification, program renewal or acceptance. Action record includes prerequisite, responsible suggested role, priority and evidence; never automatically mark completed. Current ineligibility remains visible.

Risk rules use AGI-03 codes and low/medium/high/critical/unknown. Flag evidence of excessive equity, undisclosed fees, IP transfer/exclusivity, repayment obligations, legitimacy concerns, travel or legal barriers, privacy exposure and effort. Distinguish verified unfavorable terms from unverified warning signals; no allegation of fraud solely because organizer is new or data sparse. Critical unresolved risks enter investigation even when fit is high (proposed safeguard). Effort/competitiveness are estimates with rationale; no unsupported acceptance probability.

# 4. Weighted fit and evidence confidence

| Criterion key | Weight | Low (0–25) / high (75–100) anchor |
| --- | --- | --- |
| industry | 15% | Unrelated / explicitly targets Adulis sector and model |
| stage | 15% | Maturity mismatch / expressly targets current stage |
| financial_benefit | 15% | Little useful value / meaningful accessible benefit |
| geography | 10% | Major logistics burden / feasible remote or supported travel |
| terms | 10% | Restrictive/unfavorable / transparent manageable terms |
| growth | 10% | Weak business impact / credible market or strategic access |
| mentorship | 5% | Generic / relevant expertise and networks |
| credibility | 5% | Documented adverse signals / authoritative track record |
| application_effort | 5% | High burden / manageable documents and preparation |
| competitiveness | 5% | Documented poor alignment / strong selection-criteria fit |
| commitment | 5% | Heavy time/resource cost / manageable program burden |

AGI-04 anchors: 0 clear misalignment, 25 weak, 50 mixed, 75 strong, 100 exceptional; interpolate with cited rationale. Unknown score is null, not 0/50. For known set K: fit = Σ(w × score)/Σ(w in K); null if K empty. Coverage = Σ(w in K)/100. Confidence = Σ(w × q)/100; q official current 1.0, credible secondary 0.7, unverified estimate 0.4, conflicting/unknown 0 (proposed). Conflicting unresolved values are unknown unless separate uncontested evidence supports a limited rating. Enforce unknown score → quality 0. If multiple sources differ, choose applicable evidence quality conservatively; do not use count of sources as confidence.

Thresholds by exact unrounded fit: ≥90 exceptional, ≥80 highly recommended, ≥65 recommended, ≥50 investigate, ≥30 low_priority, otherwise poor_fit; null unscored. Display one decimal with band determined by unrounded value (show precise value near boundary if needed). Confidence below 0.60 suppresses default recommendation (proposed AGI-04). Weights editable, nonnegative, total exactly 100; preserve rubric version and recompute. Decimal arithmetic, no intermediate rounding.

# 5. Recommendation routing and overrides

| Condition (ordered proposed routing) | Default surface |
| --- | --- |
| Deleted/archived/expired/cancelled | Historical library; no current apply recommendation |
| Ineligible or policy incompatible | Current exclusion, future fit/watchlist if applicable |
| Unknown or conditional eligibility; unknown policy | Investigation/conditional queue; visible required actions |
| Critical unresolved risk or conflict affecting hard gates | Investigation; explain warning; never silently suppress evidence |
| Eligible, compatible, open/rolling, fit ≥65, confidence ≥0.60 | Default recommended; rank by fit, confidence, deadline and stable ID |
| Eligible but low confidence or score unknown | Investigation; prompt for missing evidence |
| Eligible but fit <65 | Investigate/low/poor per band, still searchable |
| Upcoming or unannounced | Watchlist; never label as currently open without evidence |

Recommendation routing order checks publication and availability independently from eligibility; explicit rolling or open status required for current actionable list. Forecasts do not qualify. Within default list sort fit descending, confidence descending, then earliest known deadline, stable ID; filters can change order. Comparison view exposes all dimensions, terms, benefits and evidence. Dashboard recommended count uses distinct eligible, policy-compatible recommended cycles, not AI prose or manual bookmarks.

## Founder override contract

Equal founders may override effective relevance score or recommendation label with reason, actor and timestamp; preserve original assessment and history via assessment_override. A new override supersedes prior active one; revoke restores computed view. Overrides are visible and cannot turn a failed organizer gate into a pass, conceal unknown mandatory data, change verified facts, or bypass policy, availability and safety constraints in default recommendations. Correct factual errors through source/profile editing, not score override. Proposed: overrides are scoped to assessment revision, shown stale after recompute until reconfirmed. Dashboard default uses effective score only when valid and hard safeguards pass; expose computed score alongside it.

# 6. Worked cases and recomputation

| Synthetic case | Expected result |
| --- | --- |
| Complete global pre-MVP grant terms, all gates pass, 0% equity, fit 85 confidence .90, open | Eligible, compatible, highly recommended; not a guarantee of funding. |
| Registered entity mandatory now; profile undergoing registration | Ineligible; future flag if registration would satisfy; fit may remain high. |
| Revenue ≥$10,000, unknown profile revenue | Insufficient information; request period/currency-specific revenue. |
| Program accepts registered entity OR expressly documented alternative that Adulis meets | OR pass; not ineligible because one branch fails. |
| 20% mandatory accelerator equity, otherwise qualified | Eligible by organizer if requirements pass, policy incompatible, not recommended. |
| Only industry and stage known, scores 90 and 80, q=1 each | Fit=(15×90+15×80)/30=85; coverage .30, confidence .30; investigation despite high fit. |
| All criteria 80, official current evidence | Fit 80, coverage 1, confidence 1; highly recommended if other gates pass. |
| Deadline passed, high fit and eligible | Historical, no actionable recommendation; application history remains. |

## Versioned execution

Trigger reassessment on new published profile version, cycle/rule/claim/financial term/material event revision, rubric change, evidence invalidation or explicit refresh. Recompute deterministic eligibility promptly, queue missing AI ratings; reuse valid ratings only when inputs and rubric evidence are unchanged. Mark prior assessment stale immediately and show current pending state; do not display stale score as current recommendation. Persist assessment with cycle_revision_id, profile_version_id, rubric_id and timestamp, rule_result, criterion_result, assessment_action. Snapshot/fingerprint rule versions and selected claims so old decisions reproducible; if AGI-05 mutable child records cannot provide history, implement immutable revision references before release. Idempotent assessment input key includes cycle/profile/rubric/evidence/as-of time or equivalent validity boundary. Atomically promote only if inputs still current; newer change cannot be overwritten by late worker. Emit material eligibility/recommendation change event for AGI-09, dedup by assessment transition.

# 7. Interfaces, validation and release conditions

Proposed APIs: GET /cycles/{id}/assessments returns active and historical results with evidence; POST /cycles/{id}/evaluate enqueues authenticated reevaluation; POST /assessments/{id}/overrides and revoke validate reason, expected assessment revision and permissions. PUT /rubrics/{kind} creates a validated new version and schedules recompute; GET /recommendations accepts filters, cursor and sort, never trusts client eligibility. Investor assessment uses separate AGI-04 proposed weights (25 industry, 20 stage, 15 geography, 15 check/instrument, 15 portfolio/value, 5 access, 5 credibility); no open call is not a disqualifier. Confirm rubric before production.

| Test ID / trace | Fixture and acceptance |
| --- | --- |
| ME-01 / MAT-01 | AND/OR, founder quantifiers, unknown/N/A and conflicting predicates preserve precedence. |
| ME-02 / MAT-01,03 | Registration and revenue unknown; 15% exact boundary and >15%, negotiated range; policy separate. |
| ME-03 / MAT-02 | All-known, partly-known and all-unknown scores; exact threshold boundaries and decimal rounding. |
| ME-04 / MAT-03 | Risk estimate labeled; no invented acceptance rate; future milestone does not alter current status. |
| ME-05 / MAT-04 | Override cannot conceal hard failure; stale override after profile change; audit retained. |
| ME-06 / MET-01 | Duplicate cycles/alternatives and closed/predicted records not counted as actionable. |
| ME-07 / NFR-02,04 | Reassess 1,000 cycles with bounded jobs; AI unavailable still evaluates known rules. |
| ME-08 / INV-02 | Investor with no open call scored separately; old rubric retained on change. |

Release requires golden rule and scoring tests, property tests (bounded scores, confidence ≤ coverage, unknown never pass), concurrent profile/assessment updates, manual review of subjective anchors and reproducible historical evaluation. Proposed confidence threshold, criterion keys, comparator vocabulary, routing, override scope and investor weights are engineering choices pending review; no live opportunities or executable engine tested here.
