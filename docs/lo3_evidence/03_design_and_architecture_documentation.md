# ZFW Nexus — Design & Architecture Documentation

## 1. Architectural Separation of Concerns

Both the standalone Python Windows distribution (`/python_bi`) and the full-stack TypeScript web platform (`/server` + `/src`) enforce strict separation between **data ingestion/validation**, **statistical analytics**, and **presentation rendering**:

```text
  [data/raw_csv/*.csv]  ──or──▶  [data/zfw_demo_dataset.json]
            │                                  │
            ▼                                  ▼
   ┌────────────────────────────────────────────────────┐
   │  Ingestion & Validation Layer                      │
   │  • Python: python_bi/zfw_analytics/loader.py       │
   │  • Server: server/dataProcessor.ts (CSV + JSON)    │
   └────────────────────────┬───────────────────────────┘
                            │ Validated ZfwDatasetPayload
                            ▼
   ┌────────────────────────────────────────────────────┐
   │  Decoupled Analytical Engine                       │
   │  • Python: python_bi/zfw_analytics/metrics.py      │
   │  • Server: computeDatasetAnalytics()               │
   │    - Absolute shares & HHI concentration           │
   │    - Valid-only YoY growth (no gap interpolation)  │
   │    - 2019 pre-pandemic baseline index (2019 = 100) │
   │    - Anomaly ledger (nulls, >40%/<-30% shocks, MAD)│
   │    - Exploratory OLS forecast gate (R² >= 0.70)    │
   │    - Transparent normalized multi-criteria scoring │
   └──────────────┬────────────────────────┬────────────┘
                  │                        │
        ┌─────────▼─────────┐    ┌─────────▼─────────┐
        │ Python App Servers│    │ Express + React   │
        │  • V1 (:8051)     │    │  • V1 Executive   │
        │  • V2 (:8052)     │    │  • V2 Analytics   │
        │  • V3 (:8053)     │    │  • V3 Luxury UI   │
        └───────────────────┘    └───────────────────┘
```

### Why Zero-Dependency Python 3.11 Stdlib for Local Windows Runners
Because academic markers and stakeholders running Windows machines often encounter `pip` SSL, virtual-environment, or wheel compilation failures, `python_bi/` is implemented purely on Python 3.11's standard library (`http.server`, `csv`, `json`, `statistics`, `math`, `urllib.parse`, `unittest`). Launching any version requires only `python` in PATH and double-clicking `run_v1_windows.bat`, `run_v2_windows.bat`, or `run_v3_windows.bat`.

---

## 2. Iterative Evolution Across Three Dashboard Versions (M3 Justification)

### Version 1 — Executive Intelligence (`?v=1` / Port `8051`)
- **Target Audience:** C-suite leadership and retail expansion directors at ZFW.
- **Design Intent:** Light warm-ivory executive layout prioritising immediate headline clarity: total UAE passenger throughput, leading hub market share, single-hub profile cards (`DXB`, `AUH`, `SHJ`), high-level passenger trajectory, and Phase 1–3 strategic gating summaries.
- **Limitation Addressed in V2:** Executives requested visibility into mathematical assumptions, missing-year handling, base-effect distortions, and configurable scoring sensitivity before committing capex.

### Version 2 — Advanced Analytics (`?v=2` / Port `8052`)
- **Target Audience:** BI analysts, commercial real-estate strategists, and academic assessors.
- **Design Intent:** Structured analytical workbench exposing:
  1. Valid-only YoY delta audit tables alongside absolute passenger volumes.
  2. 2019 pre-pandemic baseline (`2019 = 100`) comparison panel (explicitly marked unavailable when 2019 rows are absent).
  3. Exploratory OLS linear trend gate that refuses to display point projections when operating on `DEMO DATA`, `n < 4` verified points, or `R² < 0.70`.
  4. Automated anomaly flags (missing entries, recovery shock spikes `> +40%`, contractions `< -30%`, and MAD robust dispersion outliers).
  5. Interactive weighted airport scoring (`Volume %`, `YoY %`, `Transit %`) normalised per available dimension with explicit missing-dimension disclosures.
- **Limitation Addressed in V3:** Dense diagnostic grids lacked brand alignment with Zafeer Fine Jewellery & Watches' luxury positioning for boardroom presentation.

### Version 3 — Luxury Decision Intelligence (`?v=3` / Port `8053` — Final Version)
- **Target Audience:** Boardroom decision-makers and luxury boutique investment committee.
- **Visual System & Aesthetic Tokens:**
  - **Primary Canvas:** Deep Burgundy (`#3B0D1E`, `#230712`) and Dark Plum (`#1B060F`, `#280915`) layered radial gradients with subtle translucent glass-like cards (`rgba(44, 12, 24, 0.74)` and crisp `1px` champagne-gold hairline borders).
  - **Primary Highlights & Charts:** Champagne Gold (`#D2B06B`, `#E7CF9B`) for headline figures, bar fills, trend strokes, and active navigation accents.
  - **Typography:** Editorial serif display titles (`Cormorant Garamond`), crisp modern UI sans-serif (`Plus Jakarta Sans`), and tabular monospace (`IBM Plex Mono`, `tabular-nums`) for every passenger metric, percentage delta, and HHI figure.
  - **Copy & Status Markers:** Warm Ivory (`#F7EFE6`) body text, Muted Stone (`#C7B6B1`) captions, and Subtle Rose (`#D4949F`) indicators for missing/gating items.
  - **Zero-Pill Governance:** Data status badges (`DEMO DATA`, `VERIFIED`, `ESTIMATED`, `MISSING`) use square/typographic micro-markers rather than generic SaaS rounded pills, keeping visual focus on data credibility.

---

## 3. Data Quality & Non-Fabrication Guardrails

1. **Missing-Value Preservation:** Blank cells, `NA`, `N/A`, `null`, `-`, and `..` remain `null` across both CSV parsing and JSON deserialization; YoY percentage returns `null` whenever either year `t` or `t-1` is `null`.
2. **Provisional Mode Disclosure:** Whenever `datasetMeta.isDemoMode === true`, banners across all three versions explicitly label displayed rows as `DEMO DATA` and lock exploratory forecasts + empirical scoring warnings.
3. **CSV Multi-File Ingestion:** Accepts up to 6 CSV files (covering the user's 4 airport CSVs simultaneously), auto-detecting airport codes (`DXB`/`AUH`/`SHJ`) from filenames or columns, year, total passengers (supporting raw units or millions), international %, transit %, and YoY %.
4. **Security & Boundary Controls:** API keys (`GEMINI_API_KEY`) stay strictly inside server-side Express memory; CSV/JSON imports enforce row/size limits and strict schema checks; Python HTML responses escape all external strings via `html.escape`.
