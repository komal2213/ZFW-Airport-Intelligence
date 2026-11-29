# Running ZFW Business Intelligence Dashboards Locally on Windows

## Prerequisites
- **Python 3.10+** installed on Windows (`python --version` in Command Prompt / PowerShell). No third-party `pip` packages are required to run any of the three versions or the automated test suite.
- *(Optional)* If you wish to use your **four original ZFW airport CSV datasets**, copy them untouched into:
  `..\data\raw_csv\`
  All three dashboard versions automatically detect and ingest CSV files in `data\raw_csv\` while preserving the original CSVs unmodified on disk. If `data\raw_csv\` is empty, the dashboards fall back to `..\data\zfw_demo_dataset.json` clearly labelled as **DEMO DATA**.

## Launching Each Dashboard Version
Double-click any launcher in `python_bi\` or run from PowerShell:

1. **Version 1 — Executive Intelligence** (`http://127.0.0.1:8051`)
   ```bat
   run_v1_windows.bat
   ```
   Or: `python apps\app_v1_executive.py`

2. **Version 2 — Advanced Analytics** (`http://127.0.0.1:8052`)
   ```bat
   run_v2_windows.bat
   ```
   Or: `python apps\app_v2_analytics.py`

3. **Version 3 — Luxury Decision Intelligence (Final Version)** (`http://127.0.0.1:8053`)
   ```bat
   run_v3_windows.bat
   ```
   Or: `python apps\app_v3_luxury.py`

## Running Automated Verification Tests
```bat
run_tests_windows.bat
```
Or: `python -m unittest tests\test_zfw_analytics.py -v`
