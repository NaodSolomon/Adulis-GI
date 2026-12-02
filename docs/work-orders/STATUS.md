# Work order status tracker

Source of truth for sequencing: [AGI-21 Master Work Order Register](AGI-21_Master_Work_Order_Register.md). Status vocabulary (AGI-20 §7): **Planned** (not executed), **In progress**, **Blocked**, **Implemented** (code exists), **Verified** (specified checks passed), **Accepted** (founder approved), **Deferred**. Don't conflate them. Only the founder moves an order to *Accepted* or authorizes the next one. There is no automatic progression.

| Work order | Title | Status | Evidence / notes |
|---|---|---|---|
| AGI-L0-001 | Repository bootstrap and targeted reconciliation | **Verified locally; awaiting founder review** | [Report](../reports/AGI-L0-001.md). No push: repository is public. Node 26 and CI not yet executed |
| AGI-L0-002 | Hosting, database and authentication feasibility | Planned | Not authorized |
| AGI-L0-003 | Authentication and authorization | Planned | Not authorized |
| AGI-L0-004 | Application shell and design system | Planned | Not authorized |
| AGI-L0-005 | Foundation release gate | Planned | Not authorized |
| AGI-L1-001 | Core intelligence schema | Planned | Not authorized |
| AGI-L1-002 | Opportunity library and quick capture | Planned | Not authorized |
| AGI-L1-003 | Investor and organization directories | Planned | Not authorized |
| AGI-L1-004 | Startup and funding report directories | Planned | Not authorized |
| AGI-L1-005 | Source management and historical records | Planned | Not authorized |
| AGI-L1-006 | Search, filters, watchlist and manual assessment | Planned | Not authorized |
| AGI-L1-007 | Calendar, basic applications and dashboard | Planned | Not authorized |
| AGI-L1-008 | Security, regression and backup restoration | Planned | Not authorized |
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

## Open founder actions blocking progress

1. Make `NaodSolomon/Adulis-GI` **private**; the agent re-verifies before any upload.
2. Separately authorize the **first push** of the local `main` history.
3. Review the [AGI-L0-001 report](../reports/AGI-L0-001.md) and the proposed [decisions D-01–D-12](../decisions/decision-log.md). Accept or reject AGI-L0-001.
4. Formally approve AGI-21 (currently labeled "Version 2.0 candidate").
5. Authorize AGI-L0-002, if accepted.
