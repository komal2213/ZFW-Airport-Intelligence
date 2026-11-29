# ZFW Nexus — Test Documentation & Verification Log

**Scope:** Covers (1) verified automated Python unit tests executed in this workspace, (2) verified TypeScript & Vite build checks for the web application, and (3) a blank Manual Windows & Real-CSV User Acceptance Testing (UAT) ledger ready for local completion.

---

## 1. Automated Python Analytics & Dashboard Test Suite (Executed & Verified)

**Command Executed:** `python3 -m unittest python_bi/tests/test_zfw_analytics.py -v` (Windows launcher: `python_bi\run_tests_windows.bat`)  
**Observed Result:** `Ran 9 tests in 0.052s` — **OK** (Exit Code `0`)

| Test Case ID | Test Class & Method Name | Verification Objective | Status |
| :--- | :--- | :--- | :--- |
| **PY-01** | `TestZfwLoader.test_loads_demo_json_and_preserves_missing_shj_2025` | Confirms `zfw_demo_dataset.json` loads with `isDemoMode = True` and preserves `SHJ 2025` as `None` (`dataStatus = "missing"`) without silent zero-fill. | Verified PASS |
| **PY-02** | `TestZfwLoader.test_rejects_malformed_json_schema` | Confirms invalid JSON structures raise `DatasetValidationError` cleanly. | Verified PASS |
| **PY-03** | `TestZfwLoader.test_csv_directory_ingestion_preserves_nulls` | Confirms CSV directory ingestion flags real CSVs (`isDemoMode = False`), parses numeric cells, and preserves blank/`N/A` entries as `None` (`missing`). | Verified PASS |
| **PY-04** | `TestZfwMetrics.test_yoy_never_interpolates_missing_years` | Confirms valid consecutive YoY calculation (`15.4 -> 17.1` = `+11.04%`) while returning `None` when a target year (`2025`) is missing. | Verified PASS |
| **PY-05** | `TestZfwMetrics.test_2019_baseline_handles_absence_honestly` | Confirms `compute_2019_baseline_deltas` sets `baselineAvailable = False` and `baselineValueMillions = None` when 2019 data is absent. | Verified PASS |
| **PY-06** | `TestZfwMetrics.test_2019_baseline_indexing_when_present` | Confirms accurate `deltaVs2019Pct` (`+10.0%`) and `recoveryIndex2019Eq100` (`110.0`) when verified 2019 baseline exists. | Verified PASS |
| **PY-07** | `TestZfwMetrics.test_forecast_suppressed_in_demo_mode_and_on_weak_fit` | Confirms exploratory forecast suppression under `is_demo_mode=True` and verifies OLS activation (`30.0M`) only when `n >= 4`, non-demo, and `R² >= 0.70`. | Verified PASS |
| **PY-08** | `TestZfwMetrics.test_anomaly_detection_and_transparent_scoring` | Confirms detection of `Missing Observation` and `Base-Effect / Shock Spike` records plus demo-flagged transparent scores across 3 hubs. | Verified PASS |
| **PY-09** | `TestDashboardVersions.test_v1_v2_v3_render_cleanly_with_demo_disclosure` | Renders V1 (`Executive Intelligence`), V2 (`Advanced Analytics` with `SUPPRESSED` forecast gate), and V3 (`Luxury Decision Intelligence` with `#D2B06B` champagne gold & `DEMO DATA PLACEHOLDER` disclosure). | Verified PASS |

---

## 2. Web TypeScript & Production Bundle Verification (Executed & Verified)

| Check ID | Command / Tool | Scope Verified | Status |
| :--- | :--- | :--- | :--- |
| **WEB-01** | `npm run lint` (`tsc --noEmit`) | Strict TypeScript validation across `server.ts`, `server/dataProcessor.ts`, and all React modules (`V1`, `V2`, `V3`, CSV uploader, SVG charts). | Verified PASS (0 errors) |
| **WEB-02** | `npm run build` (`vite build`) | Production bundle compilation & asset packaging (`dist/`). | Verified PASS |

---

## 3. Manual Windows & Original-CSV UAT Log Template (Pending Real-Data Execution)

> **[PENDING USER EXECUTION ON WINDOWS WITH THE 4 ORIGINAL ZFW CSV DATASETS]**

| UAT ID | Version / Endpoint | Test Scenario & Action | Expected Outcome | Actual Outcome (`PASS`/`FAIL`/Notes) | Executed Date |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UAT-01** | `python_bi\run_tests_windows.bat` | Run automated unit tests locally on Windows after installing Python 3.11+ | 9/9 tests pass with zero missing dependency errors | `[ ]` | `[YYYY-MM-DD]` |
| **UAT-02** | `data/raw_csv/` + `V1..V3` | Place the 4 original ZFW CSV files in `data/raw_csv/` and launch `run_v1_windows.bat` | Banner switches from `DEMO DATA` to ingested CSV source; missing cells show `MISSING`, never `0` | `[ ]` | `[YYYY-MM-DD]` |
| **UAT-03** | `V1 (:8051)` | Filter by Hub (`DXB`, `AUH`, `SHJ`) and Reference Year; export Markdown brief | KPI cards and tables update smoothly; brief downloads without error | `[ ]` | `[YYYY-MM-DD]` |
| **UAT-04** | `V2 (:8052)` | Inspect YoY gaps, 2019 baseline availability, anomaly flags, forecast gate & adjust scoring weights (`w_vol`, `w_yoy`, `w_tr`) | Ranks/scores recalculate transparently; forecasts stay suppressed if `R² < 0.70` or `n < 4` | `[ ]` | `[YYYY-MM-DD]` |
| **UAT-05** | `V3 (:8053)` | Launch Final Luxury Decision Intelligence version on desktop & tablet widths | Deep burgundy/plum theme, champagne gold highlights, ivory typography, crisp responsive cards | `[ ]` | `[YYYY-MM-DD]` |
| **UAT-06** | Web App (`:3000`) | Upload the 4 CSVs via `Data Quality` -> `Import CSV Files`, toggle `V1 / V2 / V3`, test invalid file upload error handling | Malformed upload displays graceful error alert; valid CSV batch updates all 9 modules & V2 diagnostics | `[ ]` | `[YYYY-MM-DD]` |
