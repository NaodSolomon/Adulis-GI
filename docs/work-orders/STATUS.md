# Work order status tracker

Source of truth for sequencing: [AGI-21 Master Work Order Register](AGI-21_Master_Work_Order_Register.md). Status vocabulary (AGI-20 §7): **Planned** (not executed), **In progress**, **Blocked**, **Implemented** (code exists), **Verified** (specified checks passed), **Accepted** (founder approved), **Deferred**. Don't conflate them. Only the founder moves an order to *Accepted* or authorizes the next one. There is no automatic progression.

| Work order | Title | Status | Evidence / notes |
|---|---|---|---|
| AGI-L0-001 | Repository bootstrap and targeted reconciliation | **Accepted and integrated** 2026-12-02 | [Report](../reports/AGI-L0-001.md). `main` = `24ae93b`; CI run [46863974674](https://github.com/NaodSolomon/Adulis-GI/actions/runs/46863974674) passed on Node v26.14.0. Report SHAs superseded by D-16 |
| AGI-L0-002 | Hosting, database and authentication feasibility | **Accepted and integrated** 2026-12-02 | PR #1 merged as `ba3ca87`; CI runs 46870442680 (PR) and 46870651745 (main) passed. Feasibility only: infrastructure **not** production-verified |
| AGI-L0-003 | Authentication and authorization | **Accepted and integrated** (local); hosted verification deferred | PR #2 merged as `9bdce7a`; CI 46883596444 / 46884146832. [Report](../reports/AGI-L0-003.md), [integration](../reports/AGI-L0-003-integration.md) |
| AGI-L0-004 | Application shell and design system | **Local: implemented and verified; unmerged (AGI-BATCH-001)** | [Report](../reports/AGI-L0-004.md). Branch `work/agi-l0-004` |
| AGI-L0-005 | Foundation release gate | **Local gate: PASS** (1 medium local-environment finding). **Hosted gate: not run** | [Report](../reports/AGI-L0-005.md). Branch `work/agi-l0-005` |
| AGI-L1-001 | Core intelligence schema | **Local: implemented and verified; unmerged (AGI-BATCH-001)** | [Report](../reports/AGI-L1-001.md). Migration `0002` |
| AGI-L1-002 | Opportunity library and quick capture | **Local: implemented and verified; unmerged.** DEF-L1-002-01 root-caused in AGI-L1-004 (axe + Firefox; test reloads after scan) | [Report](../reports/AGI-L1-002.md) |
| AGI-L1-003 | Investor and organization directories | **Local: implemented and verified; unmerged** | [Report](../reports/AGI-L1-003.md) |
| AGI-L1-004 | Startup and funding report directories | **Local: implemented and verified; unmerged** | [Report](../reports/AGI-L1-004.md) |
| AGI-L1-005 | Source management and historical records | **Local: implemented and verified; unmerged** | [Report](../reports/AGI-L1-005.md) |
| AGI-L1-006 | Search, filters, watchlist and manual assessment | **Local: implemented and verified; unmerged.** Open: intermittent Firefox automation crash (DEF-L1-006-01) | [Report](../reports/AGI-L1-006.md) |
| AGI-L1-007 | Calendar, basic applications and dashboard | **Local: implemented and verified; unmerged.** Open: Firefox automation crash after application actions (DEF-L1-007-01, mitigated) | [Report](../reports/AGI-L1-007.md) |
| AGI-L1-008 | Security, regression and backup restoration | **Local release-candidate verification PASSED; not production-accepted** | [Report](../reports/AGI-L1-008.md) |
| AGI-L1-009 | Founder acceptance and initial deployment | Planned | Not authorized |
| AGI-L2-001 | Bulk manual import | Planned | Not authorized |
| AGI-L2-002 | Calendar expansion | Planned | Not authorized |
| AGI-L2-003 | Durable scheduled execution and notification core | Planned | Not authorized |
| AGI-L2-004 | Email and Telegram notification-only | Planned | Not authorized |
| AGI-L2-005 | Application workflow | Planned | Not authorized |
| AGI-L2-006 | Operational dashboard and discovery tools | Planned | Not authorized |
| AGI-L2-007 | Operational release gate | Planned | Not authorized |
| AGI-L3-001 | Provider adapter and cost controls | Planned | Not authorized |
| AGI-L3-002 | Safe source retrieval and parsing | Planned | Not authorized |
| AGI-L3-003 | Extraction and classification | Planned | Not authorized |
| AGI-L3-004 | Ingestion queue and review UX | Planned | Not authorized |
| AGI-L3-005 | Ingestion release gate | Planned | Not authorized |
| AGI-L4-001 | Deterministic eligibility and policy gates | Planned | Not authorized |
| AGI-L4-002 | Opportunity recommendation scoring | Planned | Not authorized |
| AGI-L4-003 | Investor matching and risk intelligence | Planned | Not authorized |
| AGI-L4-004 | Reassessment and historical forecast | Planned | Not authorized |
| AGI-L4-005 | Cited research assistant | Planned | Not authorized |
| AGI-L4-006 | Decision intelligence release gate | Planned | Not authorized |
| AGI-L5-001 | Market statistics and funding observations | Planned | Not authorized |
| AGI-L5-002 | Investor and startup analytics | Planned | Not authorized |
| AGI-L5-003 | Investor relationship management | Planned | Not authorized |
| AGI-L5-004 | Application intelligence and document library | Planned | Not authorized |
| AGI-L5-005 | Reports and strategic dashboards | Planned | Not authorized |
| AGI-L5-006 | Market intelligence release gate | Planned | Not authorized |
| AGI-L6-001 | Weekly supplied-source monitoring | Planned | Not authorized |
| AGI-L6-002 | Independent discovery agent (optional) | Planned | Not authorized |
| AGI-L6-003 | Intelligence alerts and forecasting | Planned | Not authorized |
| AGI-L6-004 | Interactive Telegram extension (optional) | Planned | Not authorized |
| AGI-L6-005 | Autonomous release gate | Planned | Not authorized |

## Founder decisions recorded 2026-12-02

- Repository stays **public** (D-13). AGI-21 approved (D-14). D-01–D-12 approved (D-01 conditional on Node 26 runtime verification; D-03 provisional). Authentication defaults approved (D-15). Noreply commit identity (D-16).
- AGI-L0-001 accepted for its local implementation, subject to remote integration and successful CI.
- AGI-L0-002 authorized on branch `work/agi-l0-002`. No merge into `main` without separate authorization.
