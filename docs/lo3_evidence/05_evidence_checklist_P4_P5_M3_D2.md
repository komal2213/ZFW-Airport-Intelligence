# ZFW Nexus — Unit 19 LO3 Evidence Checklist & Participant Feedback Template (`P4`, `P5`, `M3`, `D2`)

**Important Academic Governance Rule:** This template contains **zero fabricated stakeholder feedback** and **zero fabricated evaluation claims**. Complete all participant forms and screenshot checklists during actual review sessions on your target environment.

---

## 1. LO3 Assessment Criteria Checklist

### P4 — Implement a Business Intelligence Solution to Meet User & Organisational Requirements
- [ ] **P4.1 Data Layer Ready:** Copy the 4 original ZFW airport CSV files into `data/raw_csv/` (or import via the web Data Quality tab) and capture a screenshot showing ingested record counts and preserved `MISSING` flags.
- [ ] **P4.2 Decoupled Analytics Verified:** Run `python_bi\run_tests_windows.bat` (or `python3 -m unittest python_bi/tests/test_zfw_analytics.py -v`) and capture full terminal output (`Ran 9 tests ... OK`).
- [ ] **P4.3 Version 1 Running:** Screenshot `V1 Executive Intelligence` (`http://127.0.0.1:8051` and Web V1 toggle) displaying KPIs, `DXB`/`AUH`/`SHJ` profiles, and data-source disclosure notes.
- [ ] **P4.4 Version 2 Running:** Screenshot `V2 Advanced Analytics` (`http://127.0.0.1:8052` and Web V2 toggle) showing valid YoY gaps, 2019 baseline panel, anomaly ledger, forecast gate status, and scoring weights.
- [ ] **P4.5 Version 3 Running (Final):** Screenshot `V3 Luxury Decision Intelligence` (`http://127.0.0.1:8053` and Web V3 toggle) demonstrating the burgundy/plum/champagne-gold/ivory/rose aesthetic, glass-like cards, interactive filters, tooltips, and Markdown brief export.

### P5 — Obtain Feedback from Users / Stakeholders on the Implemented BI Solution
- [ ] **P5.1** Conduct walkthroughs with at least 2–3 real participants (e.g., peer reviewers, tutor, retail/business stakeholders).
- [ ] **P5.2** Capture unedited responses using the structured Participant Feedback Forms in Section 2 below.
- [ ] **P5.3** Record objective usability ratings (clarity of KPIs, trust in missing-data flags, ease of filtering, visual suitability for ZFW).

### M3 — Refine the BI Solution Using Iterative Development & Feedback
- [ ] **M3.1 Baseline Comparison Screenshots:** Document side-by-side differences between `V1 (Executive)` -> `V2 (Analytics)` -> `V3 (Luxury Final)` and cite exact architectural/UX problems solved in each iteration.
- [ ] **M3.2 Post-Feedback Changes:** Log concrete code/UI changes triggered by real P5 feedback (with before/after screenshots and commit/date entries in `01_project_log_template.md`).

### D2 — Critically Evaluate the Implemented BI Solution & Data Quality Governance
- [ ] **D2.1 Limitation Analysis:** Evaluate real dataset constraints observed in your 4 CSVs (e.g., partial-year coverage, missing 2019 or 2025 hubs, aggregate passenger counts vs. luxury buyer conversion / spend per passenger).
- [ ] **D2.2 Statistical Defensibility Critique:** Explain why the forecasting gate suppressed projections where `n < 4` or `R² < 0.70`, and why COVID/post-COVID shocks invalidate naive linear extrapolation.
- [ ] **D2.3 Strategic Conclusion for ZFW:** Summarise Phase 1–3 retail recommendations strictly bounded by verified evidence and external data prerequisites (DDF/ADAC dwell-time, luxury spend per pax, lease economics).

---

## 2. Stakeholder / Participant Feedback Capture Forms

> **[NO FEEDBACK RECORDED — FORMS BELOW ARE INTENTIONALLY BLANK FOR ACTUAL PARTICIPANTS]**

### Participant Feedback Form #1
- **Participant Identifier / Role:** `[e.g., Retail Strategy Reviewer / Peer Analyst]`
- **Date of Review:** `[YYYY-MM-DD]`
- **Dashboard Version(s) Evaluated:** `[ ] V1   [ ] V2   [ ] V3`
- **Dataset Loaded During Session:** `[ ] Demo Schema   [ ] Uploaded ZFW CSVs`

| Evaluation Dimension | Rating (1–5) | Participant Verbatim Comments |
| :--- | :---: | :--- |
| 1. Executive KPI & airport comparison clarity | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 2. Transparency of missing / estimated vs. verified flags | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 3. Usefulness of V2 YoY, anomaly & scoring sensitivity controls | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 4. Alignment of V3 aesthetic with ZFW luxury brand identity | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 5. Requested improvements / confusion points | — | `[Record specific requested refinements]` |

---

### Participant Feedback Form #2
- **Participant Identifier / Role:** `[e.g., Academic Tutor / BI Stakeholder]`
- **Date of Review:** `[YYYY-MM-DD]`
- **Dashboard Version(s) Evaluated:** `[ ] V1   [ ] V2   [ ] V3`
- **Dataset Loaded During Session:** `[ ] Demo Schema   [ ] Uploaded ZFW CSVs`

| Evaluation Dimension | Rating (1–5) | Participant Verbatim Comments |
| :--- | :---: | :--- |
| 1. Executive KPI & airport comparison clarity | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 2. Transparency of missing / estimated vs. verified flags | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 3. Usefulness of V2 YoY, anomaly & scoring sensitivity controls | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 4. Alignment of V3 aesthetic with ZFW luxury brand identity | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 5. Requested improvements / confusion points | — | `[Record specific requested refinements]` |

---

### Participant Feedback Form #3
- **Participant Identifier / Role:** `[e.g., Luxury Commercial Lead / Peer Tester]`
- **Date of Review:** `[YYYY-MM-DD]`
- **Dashboard Version(s) Evaluated:** `[ ] V1   [ ] V2   [ ] V3`
- **Dataset Loaded During Session:** `[ ] Demo Schema   [ ] Uploaded ZFW CSVs`

| Evaluation Dimension | Rating (1–5) | Participant Verbatim Comments |
| :--- | :---: | :--- |
| 1. Executive KPI & airport comparison clarity | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 2. Transparency of missing / estimated vs. verified flags | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 3. Usefulness of V2 YoY, anomaly & scoring sensitivity controls | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 4. Alignment of V3 aesthetic with ZFW luxury brand identity | `[ / 5 ]` | `[Record exact participant quote or note]` |
| 5. Requested improvements / confusion points | — | `[Record specific requested refinements]` |
