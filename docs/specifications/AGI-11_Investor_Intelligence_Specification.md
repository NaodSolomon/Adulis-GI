# AGI-11 — Investor Intelligence Specification

Version 1.0 | 30 November 2026 | Internal — Founder review

## 1. Purpose, scope and traceability

AGI shall maintain a source-backed directory of capital providers, including those without an open application call, to help the three founders identify suitable financing relationships now and at subsequent stages of Adulis. This specification implements decisions 13.1–13.6, INV-01–02 and the investor parts of AGI-03–05, AGI-06–08. INV-03 is future scope. Investor intelligence is not an investor marketplace, contact scraper, automated outreach tool or guarantee of capital availability.

| Capability | Release boundary |
| --- | --- |
| Investor profiles and organization links | MVP; individual and institutional profiles, public professional contact paths, evidence and historical records. |
| Investment preferences, portfolio and transaction links | MVP; current and historical evidence, regional and industry breakdowns. |
| Current and future strategic fit | MVP; separate investor rubric, confidence, milestones, explanations and filters. |
| Research and knowledge assistant | MVP; founder-supplied sources only, cited answers and manual entry. |
| Relationship management | Future; meetings, communications, introductions, relationship stages, negotiations and follow-ups. |
| Automated solicitation / submission | Excluded; no external messages sent on behalf of founders. |

## Operating model

An investor is a capital provider; an organization is a legal or operating institution; a program master and cycle represent actual offerings. A VC firm may manage several funds, have multiple partners, and run an accelerator. Link these identities without treating a firm's mere existence as an open opportunity. A founder may manually create a profile even when no source URL is available; manual origin and missing evidence must be visible. All founders may manage shared records; author-private notes remain private in search, AI and APIs.

**Key questions answered:** Who invests in Ethiopian or African commerce startups? Which providers are compatible with pre-MVP Adulis? Which investors become relevant after registration, product launch or traction? How can founders approach them through a documented public professional channel? What is known, and what still needs verification?

## Contents

2 Identity and profile fields; 3 Evidence and ingestion; 4 Fit assessment; 5 Portfolio and interfaces; 6 Lifecycle and future CRM; 7 Acceptance and data reconciliation.

# 2. Identity, taxonomy and profile fields

| Group | Required data support (unknown values permitted) |
| --- | --- |
| Identity | Canonical name, aliases, entity type, linked organization, official website, public professional social profiles, country/HQ if documented, description. |
| Investor type | Angel, angel network, venture capital, micro VC, corporate VC, family office, impact, government fund, development finance, private equity, institutional, syndicate, other, unknown (AGI-03). |
| Mandate | Investment thesis, target sectors, stage ranges, geographic preferences, incorporation/operating market restrictions, impact or other explicit criteria. |
| Financial | Check minimum/maximum, typical check if disclosed, currency, instrument preferences, lead/follow/both/unknown, fund or vehicle context, stated terms. |
| Access | Public pitch form or email, introduction requirements, official contact links, open-call links where they exist, last verification. |
| Track record | Portfolio companies, rounds, grants or investments, date and evidence, African/Ethiopian/e-commerce/social commerce activity, fund status when documented. |
| Credibility | Evidence state, stated regulatory or official information where supplied, documented risks, disputes or conflicting sources; never assign unsupported misconduct. |
| Adulis intelligence | Current fit, future fit, score, confidence, rationale, gaps, relevant portfolio examples, last evaluated profile and rubric versions. |

## Entity model and identity resolution

Use AGI-05 `investor`, `organization`, `investor_preference`, `investor_contact`, `investor_assessment`, `funding_transaction`, `transaction_participant`. The investor record is the canonical investing identity; an investor can link to an organization, and individual investors can link to their firm only where affiliation is supported. Prefer official domain plus entity name/type/jurisdiction and effective dates, not a personal name alone. Fund vehicles are separately identifiable when check sizes or mandates differ. Record predecessor/successor and affiliation relations; avoid merging a partner, firm and fund into a single identity.

Use canonical normalized names for candidates, not as proof. Exact stable identifier plus compatible identity may auto-link; ambiguous spelling variants, similarly named funds or changed domains go to merge review. Merges preserve old IDs as redirects, affiliations, claims, participant roles and revision history. A founder can reject a candidate; replay must not reopen unchanged rejected pairs. Historical investments stay associated with the actual investing entity at the time.

# 3. Ingestion, evidence and verification

The AGI-06 pipeline accepts all approved English source types. Investor pages, portfolio directories, annual reports, startup announcements and supplied newsletters may produce investor records and transaction claims in one batch. A profile may publish immediately after schema validation with `extracted` state. Unavailable fields remain unknown; a portfolio logo does not prove amount, closing date or the precise investing vehicle. Directory traversal stays within founder-supplied scope and access restrictions.

| Claim | Preferred evidence and conflict policy |
| --- | --- |
| Thesis and current preferences | Current official investment criteria or fund mandate; dated historical statements retained. A newer mandate does not rewrite older investments. |
| Check size / terms | Official fund description or pitch guidance, with currency, effective date and scope. Historical deals are not a stated typical check unless described as such. |
| Portfolio / rounds | Investor and startup announcements, credible supplied reports; multiple sources may substantiate one event. Keep undisclosed allocation unknown. |
| Contact / pitch | Public official professional channel; do not harvest private phone numbers, personal email, home addresses or infer contacts. Record public source and freshness. |
| Geographic evidence | Distinguish explicit mandate, observed deals, operating office and founder nationality. A deal in Kenya does not prove Ethiopia eligibility. |
| Reputation / risk | Cite the exact claim, distinguish allegations from established facts; no black-box trust label based on popularity or personal characteristics. |

## Change handling

Weekly monitoring of submitted URLs compares immutable snapshot hashes. Changes to check ranges, thesis, stage, geography, credibility or pitch channel create evidence revisions and queue reassessment. A contact disappearing from a site becomes stale/unavailable, not automatically invalid or proof the investor stopped investing. A new fund vehicle may require a distinct profile. Conflicts show both claims and dates, use the authority rules in AGI-06, and do not silently replace founder-selected values.

Manual edits require an expected revision; material corrections capture reason, actor, old/new values and selected evidence. Historical contact claims are restricted to legitimate research and retention needs. Never send contact details to Claude unless required for the task; assistant outputs should favor official pitch paths. Unsupported language or blocked websites get a manual English input fallback.

# 4. Current and future fit engine

Investor fit is not program eligibility. Explicit restrictions are evaluated using AGI-08 three-valued logic; preferences influence fit, not hard gates. A fund without an application call is still a valid research target. Do not imply that meeting a thesis means an investor will finance Adulis. Apply the current version of Adulis's confirmed profile; unknown traction, revenue, incorporation jurisdiction and founder facts remain unknown.

| Proposed rubric (AGI-04) | Weight | Anchor for high fit |
| --- | ---: | --- |
| Sector / thesis | 25% | Explicit commerce/consumer technology focus. |
| Stage | 20% | Explicit support for Adulis's confirmed stage. |
| Geography | 15% | Documented willingness to fund applicable geography and entity type. |
| Check / instrument | 15% | Documented instrument and range compatible with company preferences and needs. |
| Portfolio / strategic value | 15% | Relevant demonstrated expertise, partnerships or portfolio support. |
| Access | 5% | Credible public pitch route or documented introduction path. |
| Credibility | 5% | Transparent, current and corroborated institutional information. |

Weights sum to 100; this investor-specific rubric is proposed, not approved weight-by-weight. Use AGI-08's 0/25/50/75/100 anchors; unknown criterion is null. Fit = sum(weight × score)/sum(known weights); coverage = known weights/100; confidence = sum(weight × evidence quality)/100. Display one decimal, classify using exact values and AGI-04 thresholds. No default recommendation below confidence 0.60 (proposed); zero known criteria yields null. Store current and future fit separately, future fit as a dated conditional assessment against explicit milestones, never as a fabricated future profile.

| Fit label (proposed) | Meaning |
| --- | --- |
| Suitable now | No known blocking mandate, sufficient evidence and recommended score; not a funding promise. |
| Conditional / needs research | A known condition or insufficient information needs resolution. |
| Not currently suitable | Explicit incompatible mandate or documented policy conflict. |
| Future candidate | Specific plausible milestone may change fit; may coexist with other labels. |

A policy conflict is independent of investor mandate. The 15% ceiling is the approved accelerator equity consideration, not a universal VC deal cap. Negotiable or unknown VC terms require human review. P06 supplies evidence-backed criterion suggestions and explanations; code validates references, calculates score and stores inputs. Manual overrides preserve original result and cannot suppress a hard gate or risk evidence.

# 5. Portfolio analytics and founder experience

Use `transaction_participant` to join investors to startup rounds and `startup_participation` for program alumni. Count unique transaction IDs for number of rounds, unique startup IDs for portfolio size in AGI, and unique qualifying transactions for geographic/sector involvement. Display observed counts as “in AGI knowledge base,” not lifetime totals. Do not aggregate round size as investor capital deployed; only disclosed investor-specific amounts support that metric. A co-invested $1m round remains one $1m deal even if five firms participated.

| Screen / surface | Required behavior |
| --- | --- |
| Investor directory | Search name, firm, thesis and public pitch fields; filter type, industry, geography, stage, instrument, current/future fit, confidence, verification, portfolio presence; sort by name, fit, last checked. |
| Profile overview | Name, entity type, linked organization, thesis, investment ranges, status, current/future badges, score and confidence. Explicit no-known-open-call state; no fabricated deadline. |
| Mandate & fit | Preference chips, restrictions, criterion breakdown, Adulis profile facts, unknowns, risks and future milestones. Reassess action; history and override. |
| Portfolio | Searchable companies, rounds and roles, region/sector filters, dated milestones, cross-links to startups and cycles. |
| Sources / revisions | Field evidence, official and secondary claims, latest check, disputes, manual edit and merge review. |
| Public contact paths | Verified-at, method, official source and external navigation confirmation; no internal messaging. |

Saved searches and bookmarks may include investors; personal notes are only accessible to their author. Global search and AI assistant return only authorized records and identify source and verification state. Example: “Find investors with observed African e-commerce deals that explicitly support pre-MVP startups.” Result must distinguish observed history from mandate, exclude unverified facts from hard filters by default, and explain missing fields rather than hallucinate matches. Investor activity and preference changes may feed AGI-13, using source-backed effective dates, not arbitrary edits.

# 6. Workflow, APIs and future relationship management

| Action | State / guard |
| --- | --- |
| Add / import | Validate typed identity and source claims; stage uncertain duplicate candidates; publish valid extracted fields. |
| Edit / resolve | Optimistic revision; explicit source selection; log reason; enqueue impacted assessment. |
| Reassess | Use current profile/rubric and evidence revision; old assessment retained; stale until new result committed. |
| Archive / restore | Historical record stays linkable; trash hides default results without deleting transactions. Explicit restore only. |
| Link / unlink | Validate investor, startup, organization and transaction registry references; preserve evidence and audit. |

Provisional API under /api/v1: GET/POST /investors; GET/PATCH /investors/{id}; GET /investors/{id}/portfolio, /assessments, /claims; POST /investors/{id}/evaluate, /archive, /restore; shared claim-resolution and merge endpoints. Lists accept cursor, limit, filter/sort, and return revision, verification and evidence summaries. Mutation requires active founder and expected revision where applicable; validate IDs, decimals, currency codes and enum values. Asynchronous assessments return job ID (202). No endpoint sends outreach. The same service enforces permissions for UI, APIs and AI retrieval.

## Future CRM (INV-03)

When approved for implementation, link private internal relationship records to canonical investors/organizations: owner, relationship stage, introduction source, meeting date, participants, communications log, next step, notes, negotiation status, terms and outcome. Suggested stages: research, identified, introduction requested, contacted, meeting, diligence, negotiation, committed, declined, dormant. These are future proposals, not MVP migrations. Track multiple relationships without changing investor identity; define access, retention and consent rules before importing communications. No email sending or meeting scheduling unless separately authorized. A future negotiation record must not automatically change public investor thesis or startup funding totals.

# 7. Acceptance and schema reconciliation

| Test / trace | Required fixture and expected result |
| --- | --- |
| II-01 / INV-01 | Firm with no open call appears in directory; no synthetic cycle or calendar event. |
| II-02 / INV-01,ING-05 | Same-name firms in different jurisdictions remain separate; partner, firm and fund stay distinct. |
| II-03 / INV-01,STU-02 | One round with three investors gives one transaction; roles and undisclosed checks preserved. |
| II-04 / INV-02 | Unknown stage or geography reduces confidence; explicit mismatch distinct from low strategic score. |
| II-05 / INV-02,MAT-04 | Profile and rubric change invalidates active assessment; prior output reproducible; manual override logged. |
| II-06 / ING-06–08 | Conflicting mandates and stale contacts visible; unchanged snapshot consumes no AI. |
| II-07 / AUTH-03,AI-01 | Public pitch channel cited; private notes denied to other founders and shared AI; no private contact scraping. |
| II-08 / INV-03 | No CRM, external outreach or automatic submission reachable in MVP. |

AGI-05 reconciliation before migrations: add investor alias/identity and dated affiliation or fund relationships (proposed `investor_relation` with typed target, role, effective range and evidence); preference kind mandatory/preferred/observed and effective dates; typical check and vehicle context; contact revision and availability; assessment investor revision, criterion coverage, evidence IDs, future conditions and override history; participant evidence and disclosed allocation currency. Use shared claim, registry and revision machinery instead of parallel provenance tables. Enforce unique active stable identities only where reliable. Validate decimal min ≤ max, nonnegative amounts, public contact source, participant uniqueness and typed links. Do not implement future CRM in MVP migrations.

Release requires golden scoring, duplicate and merge replay tests, authenticated search, portfolio reconciliation, and real source fixtures reviewed by founders. Investor weights, fit labels, relation schema and endpoint paths are engineering proposals; no investor database, research dataset or live integration has been created by this document.
