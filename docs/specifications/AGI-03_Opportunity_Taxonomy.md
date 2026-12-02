# AGI-03 — Opportunity Taxonomy

Version 1.0 | 30 November 2026 | Internal — Founder review

Controlled vocabularies and classification rules for funding, strategic benefits, participants, geographies and historical program cycles.

Controlled vocabularies and classification rules for funding, strategic benefits, participants, geographies and historical program cycles.

Version 1.0  •  30 November 2026  •  Internal founder review

## Taxonomy governance

Approved coverage: all 20 opportunity categories, all regions, all funding stages and all fundraising campaign types. Classification is multi-label. A primary category is a proposed display aid, not an exclusive assignment; each category has a stable code and may be deactivated but not reused. Classify by evidenced mechanism, not by organizer marketing language alone.

## Record grain

| Entity | Meaning / example (illustrative) |
| --- | --- |
| Organization | A funding provider or program operator; may run many programs. |
| Opportunity master | A persistent named program, open call, financing route or benefit offering. |
| Program cycle | A particular application round, cohort, or rolling offering; carries terms and deadlines. |
| Investor | Capital provider, individual or entity; does not require an open call. |
| Funding transaction | A disclosed award or investment into a startup, distinct from a potential opportunity. |
| Benefit package | Cash, credit, mentorship or other benefit linked to a cycle; may include alternatives. |

## Classification process

Identify the organizer and persistent program, resolve the cycle, assign evidence-supported categories and funding mechanisms, attach geographic and eligibility constraints, then attach benefits, terms, dates and verification states. If evidence is insufficient, mark classification pending; never invent a category or force an unknown value into “other”. Historical cycles retain their classifications and terms.

## Contents

2–3 Category definitions  •  4 Funding, benefits and terms  •  5 Geography, stages and eligibility  •  6 Lifecycle and verification  •  7 Investor, startup and trend taxonomies

# 2. Opportunity categories | 01–10

| Code / category | Definition and inclusion rule |
| --- | --- |
| CAT-01  Accelerator | Time-bounded, structured growth program for startups; include cohort programs whether equity-based or free. Do not require cash. |
| CAT-02  Incubator | Early-stage business formation or product-development support; typically sustained mentoring, workspace or incubation. |
| CAT-03  Grant | Non-dilutive award with no scheduled repayment when conditions are met; include restricted-use awards; exclude loans and ordinary equity. |
| CAT-04  Startup competition | Competitive pitch, challenge, hackathon or award with startup-relevant prizes or exposure. |
| CAT-05  Venture capital | Institutional equity or equity-linked startup investment route or specific open call; investor profile remains separate. |
| CAT-06  Angel investors | Individual or angel network financing route; do not treat every investor profile as an active funding call. |
| CAT-07  Funding campaign | Time-bound fundraising or investment call; includes open investor-led funding programs. Apply other applicable mechanisms too. |
| CAT-08  Crowdfunding | Public/community fundraising platform or campaign mechanism, including donation, reward, debt or equity crowdfunding. |
| CAT-09  Government funding | Public-sector administered business financing, subsidy or grant; classification describes source of funds. |
| CAT-10  NGO funding | Funding or support from nonprofit/non-governmental organizations; classify benefits and financing separately. |

## Boundary examples

A government-backed accelerator offering a grant receives CAT-01, CAT-03 and CAT-09. An open venture capital fund call receives CAT-05 and CAT-07 if the call is distinct and time-bound. The fund itself is recorded in investor intelligence, not as an automatically open opportunity.

# 3. Opportunity categories | 11–20

| Code / category | Definition and inclusion rule |
| --- | --- |
| CAT-11  Corporate innovation | Corporate-sponsored startup challenges, innovation labs or programs; may include pilots and commercial contracts. |
| CAT-12  International development | Funding or assistance from international development institutions and initiatives; distinguish grants, debt and technical assistance. |
| CAT-13  Startup fellowship | Founder/startup leadership or entrepreneurial fellowship with structured development or support. |
| CAT-14  Startup exhibition | Startup trade show, demo day, exhibition or networking event with business exposure or access. |
| CAT-15  Technology credits | Cloud, software, AI, infrastructure or other technology credits that reduce operating expenses. |
| CAT-16  Startup loan | Debt financing with repayment obligation; include subsidized and concessional loans; document interest, maturity and security. |
| CAT-17  Strategic partnership | Commercial collaboration, market access, distribution, pilot or business-development opportunity. |
| CAT-18  Research & innovation | Research, commercialization, technology development or innovation funding; capture IP conditions. |
| CAT-19  Founder scholarship | Educational or professional development scholarship for founders; distinguish from startup operating funds. |
| CAT-20  International expansion | Program supporting cross-border entry, relocation, soft landing, trade or international market access. |

## Classification governance

CAT-19 and CAT-20 are separate, correcting the earlier combined row. Category names are editable display labels; codes are immutable. New codes require founder-approved taxonomy change, migration and a mapping from old labels. Source tags remain available for audit; only approved codes drive filters.

# 4. Funding instruments, benefits and terms

| Dimension | Controlled values / rules |
| --- | --- |
| Funding mechanism | grant; prize; equity; convertible_note; SAFE_or_equivalent; debt; revenue_based; donation; reward_crowdfunding; equity_crowdfunding; debt_crowdfunding; subsidy; reimbursement; in_kind; no_funding; other; unknown. Multiple mechanisms allowed. |
| Dilution | equity_free; equity_required; contingent_equity; negotiable; unknown. Record disclosed percentage range, valuation/cap/discount and conditions separately; not inferred from category. |
| Cash amount kind | fixed; range; up_to; minimum; pool_total; per_recipient; undisclosed; not_applicable. Separate award size from whole-program pool. |
| Benefit type | cash; cloud_credit; software_credit; workspace; mentorship; training; legal; accounting; consultancy; networking; investor_access; publicity; travel; accommodation; visa_support; market_access; pilot; partnership; equipment; other. |
| Benefit value | Original currency and value; estimated equivalent only when evidence exists; distinguish cash, reimbursable, restricted and in-kind. |
| Cost type | application_fee; participation_fee; travel; accommodation; relocation; legal; repayment; interest; other. Track required/optional/covered/unknown. |
| Financial terms | Equity %, debt APR/interest, maturity, collateral, repayment, valuation, instrument, fees, restrictions, milestone disbursement, IP ownership and exclusivity. |
| Campaign mechanism | open_investment_call; investor_led_program; crowdfunding_campaign; public_award_call; rolling_pitch; other; unknown. |

## Currency policy

Store amounts as decimals and ISO 4217 currency codes. USD and ETB are derived with rate, quote direction, effective date and source. Do not sum incompatible amounts, whole pools and per-startup awards or alternative packages. Unknown or undisclosed is not zero; “up to” is a maximum, not guaranteed value.

# 5. Geography, stages and eligibility

| Dimension | Controlled values / semantics |
| --- | --- |
| Geographical regions | Ethiopia; East Africa; Africa; Middle East; Europe; North America; South America; Asia; Oceania; Global. Regions overlap; derive memberships from versioned country/region mapping, not mutually exclusive bins. |
| Country rules | ISO 3166-1 alpha-2 codes; include/exclude; applicant nationality, founder residence, incorporation, operating market or program location tracked independently. Global eligibility only when stated. |
| Attendance | remote; hybrid; in_person; unspecified. Relocation: none; temporary; permanent; optional; required_unspecified; unknown. Track visa/travel/accommodation funding separately. |
| Product maturity | idea; pre_mvp; mvp; launched; unknown. Product maturity is not identical to financing stage. |
| Commercial maturity | pre_revenue; early_traction; revenue_generating; growth; unknown; can overlap when source describes multiple. Capture quantitative thresholds separately. |
| Funding stage | bootstrapped; pre_seed; seed; series_a; series_b; series_c_plus; growth; later_stage; any_stage; other; unknown. Track stages even if not currently relevant. |
| Sector tags | social_commerce; ecommerce; consumer_technology; marketplace; retail_technology; mobile_commerce; sme_enablement; digital_economy; fintech; logistics; health; education; agriculture; climate; enterprise; hardware; other; unknown. Extend controlled sector tree as needed. |
| Requirement dimension | industry; product_maturity; commercial_maturity; financing_stage; incorporation; jurisdiction; operating_country; founder_nationality/residence/age/education/background; team_size; revenue; traction; prior_funding; IP/patent; travel; equity; other. |

Use AND/OR rule groups and explicit mandatory/preferred flags. Founder criteria specify whether any, all or a named eligible founder must qualify. Do not use sensitive personal facts unless required and explicitly supplied for that purpose.

# 6. Lifecycle, verification and risk vocabulary

| Dimension | States / meaning |
| --- | --- |
| Publication | draft; published; archived; trashed. Valid extracted items auto-publish; archive/trash distinct from application expiry. |
| Availability | announced; upcoming; open; rolling; closed; expired; cancelled; unknown. Dates determine derived expiration where cutoff is known. |
| Verification | verified; extracted; partially_verified; conflicting; outdated; unconfirmed; predicted; unavailable. Field claims retain their own status. |
| Eligibility | eligible; conditionally_eligible; ineligible; insufficient_information. Future eligibility displayed as separate flag/reason, not current eligibility. |
| Strategic fit | exceptional (90–100); highly_recommended (80–<90); recommended (65–<80); investigate (50–<65); low_priority (30–<50); poor_fit (0–<30); unscored. |
| Deadline types | application_open; application_deadline; interview; pitch; result_announcement; program_start; program_end; internal_preparation; other. |
| Deadline precision | exact_timestamp; date_only; month_only; unknown; rolling. Certainty: official; unconfirmed; predicted. Preserve original date, timezone and calendar. |
| Risk category | legitimacy; hidden_cost; equity_dilution; debt_terms; IP_restriction; exclusivity; travel/visa; legal; data_privacy; application_effort; other. Severity low/medium/high/critical/unknown; evidence required. |
| Application stage | discovered; under_review; shortlisted; approved_internally; preparing; ready; submitted; under_evaluation; interview_pitch; accepted; rejected; withdrawn; completed; archived. |

## Deadline urgency

Expired gray; 0–24 h critical red; >24 h–7 d red; >7–14 d orange; >14–30 d yellow; >30 d green; rolling blue; unannounced neutral; predicted purple. Text accompanies color. Date-only deadlines do not imply an exact hour; use an explicitly labeled conservative reminder policy.

# 7. Market intelligence and classification examples

| Dimension | Controlled values / policy |
| --- | --- |
| Investor type | angel; angel_network; venture_capital; micro_vc; corporate_vc; family_office; impact; government_fund; development_finance; private_equity; institutional; syndicate; other; unknown. Roles: lead, follow, both, unknown. |
| Startup operating state | active; inactive; acquired; shut_down; failed; unknown. Acquisition does not necessarily imply shutdown; record dated events and evidence. |
| Funding transaction | equity_round; grant; prize; debt; convertible; crowdfunding; other; unknown. Record announced/closed/estimated and disclosed value. |
| Report grain | month; quarter; year; custom period. Scope: global, region, country, sector, stage, instrument, investor type; retain denominator/methodology. |
| Metric origin | published_report; AGI_observed; derived_from_published. Never mix populations silently. Missing and suppressed are distinct from zero. |
| Source type | official_program; official_organizer; official_investor; regulator; statistical_report; media; aggregator; newsletter; social; founder_input; other. Trust depends on claim, date and authority. |

## Illustrative classification tests

Example A: African accelerator with $20,000 grant and cloud credits → CAT-01, CAT-03, CAT-15; grant + in-kind; benefits separate; remote status unknown unless disclosed. Example B: US-only seed competition → CAT-04; geography mandatory incorporation rule; Adulis currently ineligible only if profile evidence proves the mismatch, otherwise insufficient information. Example C: 2025 and 2026 calls by one operator → one master, two cycles, each with own deadlines. Example D: an investor with no current open call → investor profile, no fabricated cycle.

All examples are synthetic. Controlled values beyond explicit founder decisions are proposed implementation vocabulary, not evidence that any specific program exists.
