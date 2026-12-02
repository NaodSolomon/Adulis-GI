# Phase 0 — Cross-document consistency and feasibility audit

**AGI 1.1 candidate • 30 November 2026 • Internal**

## Executive verdict

**Proceed with controlled feasibility validation, not full implementation or production provisioning.** The original specifications provide a usable product baseline and a coherent modular-monolith direction. They do not yet establish an executable physical schema, exact provider limits under the founders' accounts, or an operationally proven $0 deployment. This review reconciles the major documented schema extensions and decision conflicts; it does not pretend to resolve every implementation detail without the repository, provider measurements or founder approval.

| Gate | Result | Required next evidence |
|---|---|---|
| Approved product scope | Coherent, with clarifications | Approve candidate addendum; confirm open policy decisions |
| Document traceability | Mapped to proposed tests | Codex verify individual case procedures and implement tests |
| Logical schema | Consolidated base + delta candidate | Design review, exact enum/JSON schemas, DDL and isolated migration tests |
| Security | Controls specified; untested | Negative tests and runtime role verification |
| Free infrastructure | Conditional; major blockers | Worker, mail, capacity, credit and recovery proof |
| Production release | NO-GO | G0–G9, all P0, founder acceptance at exact SHA |

## Method and evidence

Inputs: the 20 supplied Markdown specification files (AGI-01 through AGI-20), confirmed questionnaire decisions in this conversation, and a fresh public documentation check for candidate infrastructure. Word duplicates were not separately compared. Review assessed requirements coverage, internal compatibility, data grain, schema evolution, release sequence, operational constraints and verification. The CSV is extracted from actual requirement identifiers and text; grouped UX requirements are expanded using proposed interpretations. Supplemental controls are labeled AUD rather than silently creating approved requirements. No live system exists in the evidence reviewed. No implementation, real dataset, user accounts, migration, AI call, provider charge or integration test is asserted.

## Document review register

| Specification | Key review outcome | Related finding |
|---|---|---|
| AGI-01 Master knowledge | Later approvals govern English, Telegram and exports; retain separate future scope. Clarify weekly operational versus monthly/annual market reporting. | C01,C02,C03 |
| AGI-02 PRD | IDs mapped; grouped UX clauses need atomic tests; MET-01 recommended and submission definitions need single oracle. | C04,C05,C06 |
| AGI-03 Taxonomy | 20 category codes, multi-label; founder scholarship and international expansion distinct. Currency direction and amount grain sound; define FX references for derived values. | C07 |
| AGI-04 Profile | Pre-MVP and registration in progress confirmed; legal/financial/founder details unresolved. Confidence and investor weights remain proposals. | C08,C09 |
| AGI-05 Data | Normalized core appropriate; several downstream fields and enforceable historical references missing. | C10–C16 |
| AGI-06 Ingestion | Founder-provided only; safe, scoped extraction; requires generic job leases, immutable locator data, idempotent publish keys and partial replay support. | C10,C17 |
| AGI-07 AI | Model proposes, code decides; budget warning levels conflict with AGI-18; cache and usage lineage need schema. | C11,C18 |
| AGI-08 Eligibility | Gate ordering and confidence formula coherent; rule completeness, stale promotion and overrides need explicit contracts. | C04,C08,C12 |
| AGI-09 Calendar | Date precision/no invented cutoff sound; missing event revision, binding and forecast structures. | C13,C19 |
| AGI-10 Applications | Stage history, explicit submission and archive restore defined; history/awards/metrics need schema detail. | C05,C06,C14 |
| AGI-11 Investors | Dated investor preference and relationship data missing from base; no-call investors valid. | C09,C15 |
| AGI-12 Startups | Event-time geography/stage, funding amendments, external program link and dated status essential. | C15 |
| AGI-13 Market | Published/observed separation good; metric run and methodology provenance absent in base. PRD has no TRN-03. | C03,C16,C20 |
| AGI-14 UX | Consistent six workspaces; exact route names and comparison limit proposed; accessibility requires evidence. | C02,C21 |
| AGI-15 Architecture | Module separation suitable; queue/outbox missing in AGI-05; runtime/provider feasibility unresolved. | C10,C22 |
| AGI-16 Security | Equal founders ≠ shared personal notes; signed URL revocation caveat, invitation bootstrap and MFA decision. | C23,C24 |
| AGI-17 QA | Group mappings are not execution; capacity ambiguity and TRN-03 dangling reference; performance conditions need explicit separation. | C20,C25 |
| AGI-18 Infrastructure | Free tier is not production proof; current evidence strengthens mail, worker and backup concerns. Initial storage estimate exceeds a decimal 1 GB cap; heavy estimate rounding is valid. | C18,C22,C26–C29 |
| AGI-19 Roadmap | Controlled gates sound; local-only work allowed after authorization; phase dependencies need explicit identity/storage/date primitives. | C25,C30 |
| AGI-20 Codex | Start WO-00A, no broad autonomous coding. Repository-local review remains needed when files are installed. | C30 |

## Highest priority actions

1. Approve the product baseline and proposed architecture defaults, or revise them through ADRs. Freeze no physical schema before reviewed deltas.
2. Validate a compliant unattended worker; a free web host and a scheduled trigger do not together prove durable processing. Validate commercial use and scheduler catch-up without artificial keep-alive.
3. Resolve authenticated email and notification email independently; test three recipients. A hosting subdomain is not necessarily a usable sending domain.
4. Confirm official Claude API credit balance and no overage; initialize available AI budget to zero until verified. Never reuse subscription tokens.
5. Measure actual object and database storage with representative sources; verify daily/weekly recovery, including file objects and separate encryption key.
6. Codex should validate traceability and schema at repository level, execute isolated proof only, and return evidence before Phase 1 authorization.

## Risks and what is not yet known

The strongest downside of keeping all Level 2 P0 features at $0 is the mismatch between a small number of users and persistent operational work: parsing, weekly checks, notifications and backups run even when all founders are offline. Free services may still be suitable for a pilot. Do not characterize the website as reliably 24/7 until measurements support that claim. If no compliant free solution passes, choose explicitly between a reduced pilot (not complete MVP), an alternative free deployment, or an approved budget change. No recurring paid service is authorized.

See conflicts.md, schema.md, baseline.md, ADR-register.md and provider-register.md for the detailed corrective actions. This is a document-level review, not a code audit or legal/security certification. Individual input field contracts and exact provider SDK versions remain design/implementation tasks. The deliverable is a candidate 1.1 overlay, not 20 silently rewritten approved specifications.
