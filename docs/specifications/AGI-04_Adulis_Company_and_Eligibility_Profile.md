# AGI-04 — Adulis Company and Eligibility Profile

Version 1.0 | 30 November 2026 | Internal — Founder review

Initial canonical company record and deterministic matching contract, with explicit gaps to be completed by founders.

Initial canonical company record and deterministic matching contract, with explicit gaps to be completed by founders.

Version 1.0  •  30 November 2026  •  Internal founder review

## Profile snapshot | 30 November 2026

| Field | Value / status |
| --- | --- |
| Company display name | Adulis Social Commerce — approved. Legal registered name not confirmed. |
| Product maturity | Pre-MVP — approved. |
| Legal status | Undergoing registration — approved; jurisdiction, entity form and registration date not verified. |
| Primary sector tags | Social commerce, e-commerce, consumer technology — approved; do not assume regulated fintech classification. |
| Geographic context | Ethiopian startup context; precise incorporation jurisdiction, founder nationality/residence and current operating markets require founder confirmation. |
| Funding targets | All stages tracked; equity and debt acceptable; no minimum amount; accelerator equity ceiling 15%. |
| Travel preference | Willing to travel / temporarily relocate; program-specific feasibility remains a consideration. |
| Founder criteria | Evaluate where relevant; founder-specific eligibility facts not populated in this baseline. |
| Company profile | Editable, versioned, shared among three authorized founders. |

## Record discipline

Approved answers to Q4.1–4.11 are the authority. Other project information must not be treated as verified eligibility evidence without a dated founder-approved profile update. This is not a legal or financial opinion and no live eligibility assessment has been performed.

## Contents

2 Missing data and versioning  •  3 Eligibility logic  •  4 Weighted fit and confidence  •  5 Criteria and investor matching  •  6 Worked cases and governance

# 2. Profile completeness and versioning

| Group | Fields required for future assessments |
| --- | --- |
| Identity / legal | Legal name, incorporation country/jurisdiction, entity type, registration number/date, registration proof, tax status where required, ownership/cap table and restrictions. |
| Business | Description, problem, product, business model, revenue model, target customers, markets served/planned, operating locations, founding date, industry tags and stage. |
| Traction | Launch date, active users, sellers, customers, orders, pilots, retention or other validated traction, metric date, units and source. |
| Finance | Revenue and period, currency, previous funding by instrument/date, current capital needs, runway, debt capacity, ownership dilution constraints. Revenue and traction values are unknown here. |
| Team | Team size, founder roles, full-time/part-time, expertise, relevant education, experience, nationality/residence, age or other expressly required founder criteria. |
| Innovation / compliance | IP ownership, patents, product maturity evidence, certifications, regulatory requirements, impact metrics and relevant evidence. |
| Preferences | Travel duration, remote/hybrid preferences, debt/equity risk tolerance, fees, effort, strategic priorities, geographic constraints and scoring weights. |

## Versioning rules

Store immutable published snapshots with effective date, author and source/confirmation; edits create a draft then publish a new version. Assess against the active version, retaining older assessments and rubric versions. Mark missing facts unknown, not applicable, or withheld; never silently substitute false, zero, or a guessed value. Access to sensitive facts is minimized for AI; profile data stays private.

# 3. Eligibility decision logic

Eligibility is a rules-based assessment of mandatory requirements; strategic fit cannot override a failed hard gate. Parse rules from evidence into typed predicates with operator, value, unit, currency, applicability and mandatory flag. Evaluate each as pass, fail, unknown or not applicable. Preferred requirements influence fit, not hard eligibility.

| Current status | Deterministic proposed precedence |
| --- | --- |
| Ineligible | At least one applicable mandatory requirement is known to fail, unless a documented permitted remediation makes it conditional. Record failed requirements. |
| Conditionally eligible | All known mandatory gates pass or have explicitly permitted, actionable conditions that can be met by the relevant cutoff; no unresolvable failure or unknown hard gate. |
| Insufficient information | No definitive failure, but at least one applicable mandatory requirement, evidence source, or profile fact is unknown. |
| Eligible | All applicable mandatory gates known to pass; no unresolved mandatory condition. “No stated requirement” is not evidence of unrestricted eligibility if source incomplete. |
| Future eligibility | Separate flag with milestone, reason and evidence (e.g. incorporation or MVP launch); does not change current status. |

## Rule evaluation

Evaluate AND groups as fail if any required predicate fails, unknown if none fails and at least one unknown, otherwise pass. OR groups pass if any branch passes, fail only if all fail, otherwise unknown. Quantified founder predicates specify any/all/named founder. Dates use requirement-specific as-of time and source precision. Rule conflicts or unparseable mandatory criteria require human review. Deadline availability is independent: a closed opportunity may be eligible but not actionable.

15% accelerator equity ceiling: disclosed mandatory equity above 15% violates Adulis policy and is flagged as not currently suitable; a range spanning 15% is conditional only where negotiation is documented. Record a separate policy-fit result (compatible/incompatible/unknown), distinct from organizer eligibility. Unknown percentage requires investigation; do not generalize this ceiling to all venture deals without approval.

# 4. Strategic relevance and confidence

| Criterion | Weight | What is assessed |
| --- | --- | --- |
| Industry / business model | 15% | Sector and product/business-model alignment |
| Startup stage | 15% | Maturity and program fit |
| Financial benefits | 15% | Cash, non-cash value and usefulness |
| Geographical accessibility | 10% | Access, travel and logistics |
| Equity and financial terms | 10% | Dilution, debt and financial restrictions |
| Strategic growth | 10% | Market access, expansion, product/business impact |
| Mentorship/networking | 5% | Quality and relevance of support |
| Organizer credibility | 5% | Evidence-based reliability |
| Application effort | 5% | Time, docs, complexity (lower burden scores higher) |
| Competitiveness | 5% | Evidence-based selection prospects |
| Time/resource commitment | 5% | Program burden and opportunity cost |

## Proposed calculation contract

For each criterion assign sᵢ in [0,100] with rationale or unknown. Fit = sum(wᵢ × sᵢ) / sum(wᵢ for known criteria); null if none known. Coverage = sum(known weights)/100. Confidence = sum(wᵢ × qᵢ)/100 where qᵢ is evidence quality 0–1 and unknown = 0. Suggested q: official current 1.0; credible secondary 0.7; unverified estimate 0.4; conflicting/unknown 0. Display low confidence below 0.60 and suppress default recommendation below threshold; confidence is not a probability. Store exact score, display one decimal, classify using unrounded values: ≥90 exceptional; ≥80 highly recommended; ≥65 recommended; ≥50 investigate; ≥30 low; otherwise poor.

# 5. Criterion anchors and investor matching

Proposed consistent anchors: 0 = clear misalignment/adverse; 25 = weak; 50 = mixed; 75 = strong; 100 = exceptional. Interpolate only with evidence and rationale. Unknown is null, not a 50 default.

| Dimension | Anchor examples: low / high |
| --- | --- |
| Industry, stage | Unrelated sector or maturity / explicitly targets Adulis sector and stage. |
| Financial benefits | Negligible utility or unfavorable terms / meaningful accessible value relative to Adulis needs. No minimum funding amount. |
| Geography | Major logistical burden / remote or feasible attendance with support. Relocation is a consideration, not automatic rejection. |
| Terms | Restrictive, expensive or high dilution / favorable transparent terms with manageable risk. |
| Growth, mentoring | Generic support / credible strategic access, relevant mentors or partners. |
| Credibility | Evidence of problematic or unverifiable operator (unknown separately) / authoritative, transparent record. |
| Effort, time | High preparation/program burden / manageable commitments. |
| Competitiveness | Documented poor fit to selection criteria / strong alignment; never infer acceptance probability from sparse data. |

## Separate investor rubric — proposed

Industry thesis 25%; stage 20%; geography 15%; check-size/instrument 15%; portfolio and strategic value 15%; contact/pitch accessibility 5%; credibility 5%. Same missing-data and confidence mechanics; record current and future fit independently. This rubric is not founder-approved weight-by-weight and must be confirmed before production use. No open call is not a disqualifier.

# 6. Worked assessments and controls

| Synthetic case | Expected outcome |
| --- | --- |
| Program requires registered entity now; Adulis undergoing registration. | Ineligible if completed registration is a mandatory current gate; future flag if incorporation would resolve. High fit cannot change eligibility. |
| Grant accepts pre-MVP globally; no founder or legal gate stated on complete official terms. | Eligible if all actual mandatory requirements are satisfied and evidence complete; score depends on benefits and strategic terms. |
| Program requires $10k revenue; Adulis revenue unknown. | Insufficient information; ask for period-specific revenue, not assume zero. |
| Accelerator requires 20% equity. | Not suitable under approved 15% policy; show reason and distinguish policy mismatch from organizer eligibility. |
| Program has 80 on a 15-weight criterion and 90 on another 15-weight criterion only. | Fit = 85; coverage = 30%; confidence ≤0.30, so not default recommended despite high fit. |
| Forecasted recurring deadline, not yet official. | Future calendar event marked predicted; eligibility and fit provisional; no confirmed deadline. |

## Assessment record and overrides

Persist profile version, cycle revision, evidence IDs, rules/rubric version, criterion values/quality/rationales, status, confidence, improvement actions, risks and evaluated time. Founder override stores author, reason, timestamp, prior assessment and new recommendation; cannot rewrite underlying verified eligibility evidence or hide mandatory failure. Reassess on profile/term/rule changes; mark old result stale until complete.

The score formula, confidence threshold, investor weights, remediation policy and anchor examples are proposed implementation details. They operationalize approved weights and requirements but require fixture validation and founder review before release.
