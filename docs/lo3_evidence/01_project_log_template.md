# ZFW Nexus — Unit 19 LO3 Dated Project Log & Milestone Ledger

**Brand / Subject:** Zafeer Fine Jewellery & Watches (ZFW) — UAE Airport Expansion Business Intelligence Platform  
**Assessment Scope:** BTEC Unit 19 — Business Intelligence (LO3: Implementation, Review & Iterative Refinement)  
**Data Governance Notice:** Any entry referencing `zfw_demo_dataset.json` explicitly reflects `DEMO DATA` placeholder schema rows. Empirical passenger figures, stakeholder quotes, and Windows execution evidence are left blank (`[TBD]`) until executed with the actual ZFW CSV files and live participants.

---

## 1. Completed Build Log (Verified Workspace Record)

| Date | Stage | Activity & Technical Scope | Key Artefacts Produced | Verification & Decisions |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-26 (Turn 1) | Foundation & Web UI Scaffold | Built ZFW Nexus executive React + Express architecture with 9 core BI modules, custom SVG charts, `DEMO DATA` schema contract, and server-side analytical proxy (`/api/intelligence/analyze`). | `server.ts`, `server/dataProcessor.ts`, `src/App.tsx`, `src/components/modules/*`, `data/zfw_demo_dataset.json` | Compiled & linted cleanly (`tsc --noEmit`, `vite build`). Paid Gemini tier declined; configured `'gemini-4-hydrogen'` with high thinking level and grounded prompt constraints. |
| 2026-11-26 (Stage 1) | Workspace Inspection & Python Analytics Core | Audited workspace directory; documented absence of the 4 external ZFW CSV files, project planning docs, LO3 brief, and reference image. Implemented decoupled pure-Python analytics core (`zfw_analytics`) using Python 3.11 stdlib so Windows runs require zero third-party `pip` packages. | `python_bi/zfw_analytics/loader.py`, `metrics.py`, `exporter.py`, `__init__.py` | Preserves raw CSV nulls without zero-filling/interpolation; suppresses forecasts in demo mode or when `n < 4` or `R² < 0.70`; checks 2019 baseline availability explicitly. |
| 2026-11-26 (Stage 2) | Python Multi-Version Dashboards & Automated Tests | Built three separate runnable Python dashboard servers (`V1` port `8051`, `V2` port `8052`, `V3` port `8053`), Markdown/JSON export routes, Windows `.bat` launchers, and automated `unittest` suite. | `python_bi/apps/app_v1_executive.py`, `app_v2_analytics.py`, `app_v3_luxury.py`, `dashboard_server.py`, `run_v*_windows.bat`, `python_bi/tests/test_zfw_analytics.py` | Fixed Python 3.11 f-string compatibility in `app_v2_analytics.py` and test import path resolution; 9/9 unit tests passing via `unittest`. |
| 2026-11-26 (Stage 3) | Web App V1/V2/V3 Upgrade & Multi-CSV Ingestion | Upgraded live web interface with V1 (Executive), V2 (Advanced Analytics), and V3 (Luxury Decision Intelligence) version switcher, interactive scoring sliders, 2019 baseline/anomaly/forecast suite, and multi-CSV upload endpoint (`/api/datasets/import-csv`). | `src/components/modules/AdvancedAnalyticsSuite.tsx`, updated `ExecutiveShell.tsx`, `DataQualityModule.tsx`, `InteractiveCharts.tsx`, `server.ts`, `server/dataProcessor.ts` | Verified with `tsc --noEmit` and Vite production compile; dark luxury theme tokens aligned across light V1/V2 and burgundy/plum/gold V3 editions. |
| 2026-11-26 (Stage 4) | LO3 Evidence Pack Generation | Authored structured templates for LO3 project logs, traceability matrix, design/architecture specification, test logs, and P4/P5/M3/D2 checklists without fabricating user feedback or external metrics. | `docs/lo3_evidence/01..05_*.md` | Strictly separates verified implementation actions from blank participant/Windows templates. |

---

## 2. User Execution & CSV Integration Log Template (Ready for Real Runs)

Complete each row as you integrate the 4 original ZFW airport CSV datasets and test on Windows.

| Date (`YYYY-MM-DD`) | Session Owner | Milestone / Action Performed | Input Files / Version Tested | Outcome / Observed Limitations | Evidence Captured (Filename / Ref) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `[YYYY-MM-DD]` | `[Student Name]` | Copied the 4 original ZFW airport CSV datasets into `data/raw_csv/` and verified column headers & missing values | `[List actual 4 CSV filenames]` | `[Record date ranges, nulls, caveats]` | `[Screenshot / log ref]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Executed `python_bi\run_tests_windows.bat` on Windows | `python_bi/tests/test_zfw_analytics.py` | `[Pass/Fail count]` | `[Screenshot ref]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Tested Version 1 (`run_v1_windows.bat` on `http://127.0.0.1:8051`) with real CSV datasets | `app_v1_executive.py` + CSVs | `[Notes on KPIs & filters]` | `[P4/M3 Screenshot ref]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Tested Version 2 (`run_v2_windows.bat` on `http://127.0.0.1:8052`) — YoY, 2019 baseline, anomalies, forecast gate, scoring weights | `app_v2_analytics.py` + CSVs | `[Notes on statistical gates & weights]` | `[P4/M3 Screenshot ref]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Tested Version 3 (`run_v3_windows.bat` on `http://127.0.0.1:8053`) & Web V3 (`http://localhost:3000`) | `app_v3_luxury.py` & React V3 | `[Notes on aesthetic & executive readability]` | `[P4/D2 Screenshot ref]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Conducted Participant Review Session #1 (V1 -> V2 -> V3 walkthrough) | Live V1 / V2 / V3 | `[Summary of real participant notes]` | `[P5 Feedback Form #1]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Conducted Participant Review Session #2 (Executive & Analytics critique) | Live V1 / V2 / V3 | `[Summary of real participant notes]` | `[P5 Feedback Form #2]` |
| `[YYYY-MM-DD]` | `[Student Name]` | Applied post-feedback refinements & compiled final LO3 evaluation | `[Modified modules]` | `[Changes made & rationale]` | `[M3/D2 Evidence ref]` |
