# ZFW Nexus — Requirement Traceability Matrix (RTM)

**Purpose:** Links each functional, analytical, aesthetic, and governance requirement of **ZFW Nexus** to concrete source modules and automated verification checks across both the Python Windows suite (`python_bi/`) and the TypeScript/React full-stack web platform (`server/`, `src/`).

---

## 1. Workspace Discovery Caveat (Audit Transparency)

Prior to Stage 1 implementation, inspection of the workspace root (`/`) confirmed that the following external user artefacts were **not included** in this environment:
1. The four original ZFW airport CSV datasets.
2. Pre-existing project planning documents (data plan, analysis plan, design plan).
3. The Unit 19 LO3 assignment brief text.
4. The visual reference image.

Consequently, all analytical logic is built schema-first against `/data/zfw_demo_dataset.json` (`DEMO DATA`) plus a flexible multi-CSV ingestion pipeline (`python_bi/zfw_analytics/loader.py` and `server/dataProcessor.ts`) ready to ingest the 4 real CSV datasets locally without altering application code.

---

## 2. Traceability Matrix

| Req ID | Requirement Summary | Python Core / Desktop Implementation | Full-Stack Web Implementation | Automated Verification / Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **REQ-01** | **Version 1 — Executive Intelligence:** Strategic KPIs, UAE airport comparisons (`DXB`, `AUH`, `SHJ`), passenger trends, and decision summaries | `python_bi/apps/app_v1_executive.py` (`render_v1_page`, port `8051`), `run_v1_windows.bat` | `src/components/layout/ExecutiveShell.tsx` (`V1` toggle), `ExecutiveOverview.tsx`, `AirportComparisonModule.tsx` | `TestDashboardVersions.test_v1_v2_v3_render_cleanly_with_demo_disclosure`; `tsc --noEmit`; `vite build` |
| **REQ-02** | **Version 2 — Advanced Analytics:** Absolute volumes, valid YoY growth, 2019 baseline recovery indexing, anomaly detection, forecast gate, transparent hub scoring | `python_bi/apps/app_v2_analytics.py` (`render_v2_page`, port `8052`), `zfw_analytics/metrics.py`, `run_v2_windows.bat` | `src/components/modules/AdvancedAnalyticsSuite.tsx`, `MarketAndVolumeModules.tsx`, `DestinationAnalysisModule.tsx`, `server/dataProcessor.ts` | `TestZfwMetrics` (5 tests covering YoY, 2019 baseline, forecast suppression, anomalies, scoring); `TestDashboardVersions` |
| **REQ-03** | **Version 3 — Luxury Decision Intelligence (Final):** Deep burgundy/plum palette, champagne gold charts & borders, warm ivory text, subtle rose accents, glass-like cards | `python_bi/apps/app_v3_luxury.py` (`render_v3_page`, port `8053`), `run_v3_windows.bat` | `src/index.css` (`@custom-variant dark`), `ExecutiveShell.tsx` (`v3` dark class), `InteractiveCharts.tsx`, all `src/components/modules/*.tsx` | `TestDashboardVersions.test_v1_v2_v3_render_cleanly_with_demo_disclosure` (checks `#D2B06B` champagne gold & demo guardrail); `tsc --noEmit` |
| **REQ-04** | **Decoupled Analytics Architecture:** Separate analytical computations cleanly from UI/HTML/React presentation | `python_bi/zfw_analytics/loader.py`, `metrics.py`, `exporter.py` (no HTML/HTTP code inside analytics package) | `server/dataProcessor.ts` (server-side validation & `computeDatasetAnalytics`) separate from `src/components/*` | Modular unit tests import `zfw_analytics.*` directly without starting HTTP servers |
| **REQ-05** | **Strict Non-Fabrication & Null Preservation:** Never invent passenger numbers, interpolate missing years, or disguise placeholder rows as empirical evidence | `load_csv_directory` & `compute_yoy_series` preserve `None` for empty/`N/A` cells and emit `missing` status flags | `DataStatusIndicator.tsx` (zero-pill verified/estimated/missing/demo markers); explicit `DEMO DATA` banner when `isDemoMode === true` | `test_loads_demo_json_and_preserves_missing_shj_2025`, `test_csv_directory_ingestion_preserves_nulls`, `test_yoy_never_interpolates_missing_years` |
| **REQ-06** | **Statistically Defensible Forecasting Gate:** Suppress predictive output unless verified sample `n >= 4`, non-demo mode, and OLS `R² >= 0.70` | `evaluate_exploratory_forecast` in `python_bi/zfw_analytics/metrics.py` | `evaluateExploratoryForecast` in `server/dataProcessor.ts` + gate banner in `AdvancedAnalyticsSuite.tsx` | `test_forecast_suppressed_in_demo_mode_and_on_weak_fit` |
| **REQ-07** | **2019 Pre-Pandemic Baseline Comparison:** Compute `deltaVs2019Pct` and `2019 = 100` index when 2019 exists; clearly mark unavailable otherwise | `compute_2019_baseline_deltas` in `python_bi/zfw_analytics/metrics.py` | `compute2019BaselineDeltas` in `server/dataProcessor.ts` + baseline card in `AdvancedAnalyticsSuite.tsx` | `test_2019_baseline_handles_absence_honestly`, `test_2019_baseline_indexing_when_present` |
| **REQ-08** | **Interactive Filtering, Drill-Down & Exports:** Filter by airport, year, tier, provenance; export analytical briefs & cleaned JSON | Query-string filters + `/export/brief.md` & `/export/cleaned.json` in `dashboard_server.py` | Top bar hub/year/tier/status filters + brief download in `ExecutiveShell.tsx` & `DataQualityModule.tsx` | Exercised across `test_v1_v2_v3_render_cleanly_with_demo_disclosure` |
| **REQ-09** | **Multi-CSV & JSON Ingestion + Schema Validation:** Validate uploaded or local `data/raw_csv/*.csv` files and reject malformed schemas gracefully | `load_json_dataset`, `load_csv_directory`, `DatasetValidationError` | `POST /api/datasets/import`, `POST /api/datasets/import-csv`, `GET /api/datasets/schema` in `server.ts` & `DataQualityModule.tsx` | `test_rejects_malformed_json_schema`, `test_csv_directory_ingestion_preserves_nulls` |
| **REQ-10** | **Grounded AI Brief Protection & Security:** Keep `GEMINI_API_KEY` server-only, enforce HTML/input sanitization, avoid raw HTML injection | `html.escape` (`esc()`) in Python HTML rendering (`apps/*.py`); localhost `127.0.0.1` binding | Server-only `@google/genai` proxy in `server.ts`, strict payload checks, zero client secrets | Code inspection + `tsc --noEmit` |
| **REQ-11** | **Unit 19 LO3 Evidence Pack:** Dated log templates, traceability, design/architecture docs, test logs, P4/P5/M3/D2 checklists without fabricated feedback | Referenced inside `python_bi/README_WINDOWS.md` | Referenced across Methodology & Data Quality views | `docs/lo3_evidence/01..05_*.md` |
