"""Automated unit tests for ZFW Business Intelligence Python analytics core & V2 Decision Engine."""

from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from zfw_analytics.loader import (
    DatasetValidationError,
    load_cleaned_aistudio_bundle,
    load_csv_directory,
    load_json_dataset,
)
from zfw_analytics.metrics import (
    compute_2019_baseline_deltas,
    compute_scenarios,
    compute_sensitivity_sweep,
    compute_transparent_scores,
    compute_v2_decision_scores,
    compute_yoy_series,
    detect_anomalies,
    evaluate_exploratory_forecast,
)

ROOT_DIR = Path(__file__).resolve().parents[2]
DEMO_JSON = ROOT_DIR / "data" / "zfw_demo_dataset.json"
CLEANED_ASSETS_DIR = ROOT_DIR / "public" / "assets" / "aistudio"


class TestZfwLoader(unittest.TestCase):
    def test_loads_demo_json_and_preserves_missing_shj_2025(self) -> None:
        dataset = load_json_dataset(DEMO_JSON)
        self.assertTrue(dataset["datasetMeta"]["isDemoMode"])
        shj_2025 = next(
            r
            for r in dataset["airportAnnualSeries"]
            if r["airportCode"] == "SHJ" and r["year"] == 2025
        )
        self.assertIsNone(shj_2025["totalPassengersMillions"])
        self.assertEqual(shj_2025["dataStatus"], "missing")

    def test_rejects_malformed_json_schema(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad_file = Path(tmp) / "bad.json"
            bad_file.write_text('{"invalid": true}', encoding="utf-8")
            with self.assertRaises(DatasetValidationError):
                load_json_dataset(bad_file)

    def test_csv_directory_ingestion_preserves_nulls(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            csv_path = Path(tmp) / "DXB_traffic.csv"
            with csv_path.open("w", newline="", encoding="utf-8") as handle:
                writer = csv.writer(handle)
                writer.writerow(["year", "passengers_millions", "transit_pct"])
                writer.writerow(["2019", "86.4", "55.0"])
                writer.writerow(["2020", "25.9", "60.0"])
                writer.writerow(["2021", "", "N/A"])

            ingested = load_csv_directory(tmp)
            self.assertFalse(ingested["datasetMeta"]["isDemoMode"])
            rows = ingested["airportAnnualSeries"]
            self.assertEqual(len(rows), 3)
            self.assertIsNone(rows[2]["totalPassengersMillions"])
            self.assertEqual(rows[2]["dataStatus"], "missing")

    def test_loads_real_cleaned_csv_bundle_with_audit_rules(self) -> None:
        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)
        self.assertFalse(dataset["datasetMeta"]["isDemoMode"])
        annual = dataset["airportAnnualSeries"]
        self.assertEqual(len(annual), 26)
        # Verify 4 airports loaded incl. RKT
        self.assertEqual({r["airportCode"] for r in annual}, {"DXB", "AUH", "SHJ", "RKT"})
        # Verify AUH 2023 is preserved as non-comparable emirate-wide
        auh_2023 = next(r for r in annual if r["airportCode"] == "AUH" and r["year"] == 2023)
        self.assertFalse(auh_2023["isComparableSingleAirport"])
        # Verify SHJ undisclosed Jul-Aug 2023 passenger list preserves None
        shj_note = next(
            r for r in dataset["auhShjRouteMarkets"]
            if r["airport"] == "SHJ" and r["metricType"] == "destination_route_note"
        )
        self.assertIsNone(shj_note["passengers"])


class TestZfwMetrics(unittest.TestCase):
    def test_yoy_never_interpolates_missing_years_or_non_comparable_auh(self) -> None:
        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)
        auh_yoy = compute_yoy_series(dataset["airportAnnualSeries"], "AUH", strict_comparability=True)
        yoy_2023 = next(r for r in auh_yoy if r["year"] == 2023)
        self.assertIsNone(yoy_2023["yoyGrowthPct"])
        self.assertIn("NOT directly comparable", yoy_2023["validityNote"])
        # AUH 2024 must remain unavailable (no 2024 record in cleaned CSV)
        self.assertFalse(any(r["year"] == 2024 for r in auh_yoy))

        rkt_yoy = compute_yoy_series(dataset["airportAnnualSeries"], "RKT", strict_comparability=True)
        yoy_2022 = next(r for r in rkt_yoy if r["year"] == 2022)
        self.assertIsNone(yoy_2022["yoyGrowthPct"])
        # RKT 2024 (+26.9% / +26.92% fallback) must be rejected because 2023 (0.52M) is backward-derived
        yoy_2024 = next(r for r in rkt_yoy if r["year"] == 2024)
        self.assertIsNone(yoy_2024["yoyGrowthPct"])
        self.assertIn("derived", yoy_2024["validityNote"].lower())

        # DXB and SHJ valid 2024 YoY calculations remain accurate
        dxb_yoy = compute_yoy_series(dataset["airportAnnualSeries"], "DXB", strict_comparability=True)
        dxb_2024 = next(r for r in dxb_yoy if r["year"] == 2024)
        self.assertEqual(dxb_2024["yoyGrowthPct"], 6.24)

        shj_yoy = compute_yoy_series(dataset["airportAnnualSeries"], "SHJ", strict_comparability=True)
        shj_2024 = next(r for r in shj_yoy if r["year"] == 2024)
        self.assertEqual(shj_2024["yoyGrowthPct"], 11.33)

    def test_derived_baseline_cannot_generate_valid_yoy_on_custom_series(self) -> None:
        synthetic_series = [
            {
                "airportCode": "RKT",
                "year": 2023,
                "totalPassengersMillions": 0.52,
                "dataStatus": "estimated",
                "isComparableSingleAirport": True,
                "isEstimatedOrDerived": True,
                "source": "Derived estimate from 2024 growth rate",
                "auditNote": "Derived estimate; do not treat as an independently reported observed value.",
            },
            {
                "airportCode": "RKT",
                "year": 2024,
                "totalPassengersMillions": 0.66,
                "yoyGrowthPct": None,
                "dataStatus": "verified",
                "isComparableSingleAirport": True,
                "isEstimatedOrDerived": False,
                "source": "RAK Airport release",
            },
        ]
        res = compute_yoy_series(synthetic_series, "RKT", strict_comparability=True)
        y2024 = next(r for r in res if r["year"] == 2024)
        self.assertIsNone(y2024["yoyGrowthPct"])

    def test_2019_baseline_handles_absence_honestly(self) -> None:
        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)
        rkt_base = compute_2019_baseline_deltas(dataset["airportAnnualSeries"], "RKT")
        self.assertFalse(rkt_base["baselineAvailable"])
        self.assertIsNone(rkt_base["baselineValueMillions"])

        dxb_base = compute_2019_baseline_deltas(dataset["airportAnnualSeries"], "DXB")
        self.assertTrue(dxb_base["baselineAvailable"])
        dxb_2024 = next(c for c in dxb_base["comparisons"] if c["year"] == 2024)
        self.assertEqual(dxb_2024["recoveryIndex2019Eq100"], 106.8)

    def test_forecast_suppressed_on_covid_break_and_insufficient_series(self) -> None:
        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)
        # Full DXB history fails OLS R^2 >= 0.70 due to 2020 COVID shock
        dxb_full = evaluate_exploratory_forecast(dataset["airportAnnualSeries"], "DXB", is_demo_mode=False)
        self.assertFalse(dxb_full["defensible"])
        self.assertIsNone(dxb_full["nextYearForecastMillions"])

        # AUH & RKT suppressed even post-2021 due to n < 4 comparable non-derived observations
        auh_post = evaluate_exploratory_forecast(dataset["airportAnnualSeries"], "AUH", is_demo_mode=False, min_year=2021)
        self.assertFalse(auh_post["defensible"])
        rkt_post = evaluate_exploratory_forecast(dataset["airportAnnualSeries"], "RKT", is_demo_mode=False, min_year=2021)
        self.assertFalse(rkt_post["defensible"])

    def test_v2_scoring_scenarios_and_sensitivity_rank_crossovers(self) -> None:
        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)
        scored = compute_v2_decision_scores(dataset, strict_comparability=True, missing_mode="penalize_zero")
        self.assertEqual(len(scored), 4)
        self.assertEqual(scored[0]["airportCode"], "DXB")

        scenarios = compute_scenarios(dataset, strict_comparability=True)
        self.assertEqual(len(scenarios), 4)
        by_id = {s["id"]: s for s in scenarios}
        self.assertEqual(by_id["flagship-scale"]["topHub"], "DXB")
        self.assertEqual(by_id["balanced-recovery"]["topHub"], "DXB")
        self.assertEqual(by_id["audit-first"]["topHub"], "DXB")
        # With RKT derived 2023 baseline excluded, SHJ (11.33% YoY, 125.7 recovery) leads Challenger Velocity Tilt
        self.assertEqual(by_id["challenger-growth"]["topHub"], "SHJ")

        # Sweeping marketDepth vs challenger weights reveals deterministic points & crossovers
        sweep = compute_sensitivity_sweep(
            dataset,
            base_weights={"scale": 15.0, "recovery": 35.0, "momentum": 30.0, "marketDepth": 10.0, "reliability": 10.0},
            criterion="marketDepth",
            strict_comparability=True,
        )
        self.assertEqual(len(sweep["points"]), 11)
        self.assertIsInstance(sweep["crossovers"], list)

    def test_anomaly_separation_and_legacy_transparent_scores(self) -> None:
        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)
        anomalies = detect_anomalies(dataset["airportAnnualSeries"])
        self.assertTrue(any(a["category"] == "Statistical Anomaly" for a in anomalies))
        self.assertTrue(any(a["category"] == "Known Reporting Limitation" for a in anomalies))

        demo = load_json_dataset(DEMO_JSON)
        scores = compute_transparent_scores(demo["airportAnnualSeries"], reference_year=2024, is_demo_mode=True)
        self.assertEqual(len(scores), 3)
        self.assertTrue(all(s["isDemoPlaceholder"] for s in scores))


class TestDashboardVersions(unittest.TestCase):
    def test_v1_v2_v3_render_cleanly_with_cleaned_bundle(self) -> None:
        from apps.app_v1_executive import render_v1_page
        from apps.app_v2_analytics import render_v2_page
        from apps.app_v3_luxury import render_v3_page

        dataset = load_cleaned_aistudio_bundle(CLEANED_ASSETS_DIR)

        html_v1 = render_v1_page(dataset, {"hub": ["ALL"], "year": ["2024"]})
        self.assertIn("Version 1: Executive Intelligence", html_v1)

        html_v2 = render_v2_page(dataset, {"drill": ["DXB"], "sweep": ["scale"]})
        self.assertIn("Version 2: Advanced Decision Intelligence", html_v2)
        self.assertIn("Scenario A: Flagship Luxury Scale", html_v2)
        self.assertIn("Exploratory Forecasting Gate", html_v2)

        html_v3 = render_v3_page(dataset, {"hub": ["DXB"], "year": ["2024"]})
        self.assertIn("Luxury Decision Intelligence", html_v3)
        self.assertIn("#D2B06B", html_v3)


if __name__ == "__main__":
    unittest.main()
