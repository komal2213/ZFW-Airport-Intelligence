"""Pure analytical calculations for ZFW Airport Expansion Intelligence (Versions 1-3)."""

from __future__ import annotations

import math
from statistics import median
from typing import Any

ALL_HUBS = ("DXB", "AUH", "SHJ", "RKT")

SCENARIO_PROFILES: list[dict[str, Any]] = [
    {
        "id": "flagship-scale",
        "name": "Scenario A: Flagship Luxury Scale",
        "weights": {"scale": 40.0, "recovery": 10.0, "momentum": 10.0, "marketDepth": 25.0, "reliability": 15.0},
    },
    {
        "id": "balanced-recovery",
        "name": "Scenario B: Balanced Recovery & Growth",
        "weights": {"scale": 25.0, "recovery": 25.0, "momentum": 25.0, "marketDepth": 15.0, "reliability": 10.0},
    },
    {
        "id": "audit-first",
        "name": "Scenario C: Audit-Grade Low Risk",
        "weights": {"scale": 20.0, "recovery": 15.0, "momentum": 10.0, "marketDepth": 20.0, "reliability": 35.0},
    },
    {
        "id": "challenger-growth",
        "name": "Scenario D: Challenger Velocity Tilt",
        "weights": {"scale": 10.0, "recovery": 30.0, "momentum": 35.0, "marketDepth": 15.0, "reliability": 10.0},
    },
]


def _has_derived_passenger_figure(row: dict[str, Any] | None) -> bool:
    if not row:
        return False
    provenance = " ".join(
        str(row.get(k) or "") for k in ("auditNote", "confidenceNote", "source")
    ).lower()
    return any(
        token in provenance
        for token in (
            "derived estimate",
            "derived:",
            "derived from",
        )
    )


def compute_yoy_series(
    annual_series: list[dict[str, Any]],
    airport_code: str,
    strict_comparability: bool = True,
) -> list[dict[str, Any]]:
    """
    Compute valid Year-on-Year growth strictly from consecutive comparable non-derived single-airport years.
    Never interpolates missing gaps or calculates YoY across derived baselines or AUH 2023 scope breaks.
    """
    rows = sorted(
        (r for r in annual_series if r.get("airportCode") == airport_code),
        key=lambda r: r["year"],
    )
    by_year = {r["year"]: r for r in rows}
    results: list[dict[str, Any]] = []

    for row in rows:
        yr = row["year"]
        curr_val = row.get("totalPassengersMillions")
        curr_comp = row.get("isComparableSingleAirport", True)
        prev_row = by_year.get(yr - 1)
        prev_val = prev_row.get("totalPassengersMillions") if prev_row else None
        prev_comp = prev_row.get("isComparableSingleAirport", True) if prev_row else True

        computed_yoy: float | None = None
        valid_reason = "Valid consecutive non-null comparison"

        if strict_comparability and not curr_comp:
            valid_reason = row.get("comparabilityFlag") or f"Excluded {yr}: non-comparable emirate-wide scope"
        elif strict_comparability and prev_row and not prev_comp:
            valid_reason = f"Excluded: prior year ({yr - 1}) boundary non-comparable"
        elif _has_derived_passenger_figure(row):
            valid_reason = f"Excluded {yr}: current year figure is backward-derived"
        elif _has_derived_passenger_figure(prev_row):
            valid_reason = f"Excluded: prior year ({yr - 1}) baseline is backward-derived"
        elif (
            "yoyGrowthPct" in row
            and row.get("yoyGrowthPct") is None
            and prev_row
            and prev_row.get("isEstimatedOrDerived")
        ):
            valid_reason = f"Excluded: prior year ({yr - 1}) baseline flagged estimated/derived"
        elif curr_val is None:
            valid_reason = f"Missing current year ({yr}) observation"
        elif prev_val is None:
            valid_reason = f"Missing prior year ({yr - 1}) baseline"
        elif prev_val <= 0:
            valid_reason = f"Non-positive prior year ({yr - 1}) baseline"
        else:
            computed_yoy = round(((curr_val - prev_val) / prev_val) * 100.0, 2)

        results.append(
            {
                "airportCode": airport_code,
                "year": yr,
                "passengersMillions": curr_val,
                "yoyGrowthPct": computed_yoy,
                "dataStatus": row.get("dataStatus", "missing"),
                "isComparableSingleAirport": curr_comp,
                "source": row.get("source", "Unspecified"),
                "validityNote": valid_reason,
            }
        )
    return results


def compute_2019_baseline_deltas(
    annual_series: list[dict[str, Any]],
    airport_code: str,
) -> dict[str, Any]:
    """Compare all available years against the 2019 pre-pandemic baseline."""
    rows = sorted(
        (r for r in annual_series if r.get("airportCode") == airport_code),
        key=lambda r: r["year"],
    )
    row_2019 = next((r for r in rows if r["year"] == 2019), None)
    val_2019 = row_2019.get("totalPassengersMillions") if row_2019 else None

    if val_2019 is None or val_2019 <= 0:
        return {
            "airportCode": airport_code,
            "baselineYear": 2019,
            "baselineAvailable": False,
            "baselineValueMillions": None,
            "note": (
                "2019 pre-pandemic baseline is absent in the active dataset; "
                "recovery index cannot be calculated without fabricating a baseline."
            ),
            "comparisons": [],
        }

    comparisons = []
    for row in rows:
        yr = row["year"]
        val = row.get("totalPassengersMillions")
        delta_pct = (
            round(((val - val_2019) / val_2019) * 100.0, 2)
            if val is not None
            else None
        )
        comparisons.append(
            {
                "year": yr,
                "passengersMillions": val,
                "deltaVs2019Pct": delta_pct,
                "recoveryIndex2019Eq100": round((val / val_2019) * 100.0, 1)
                if val is not None
                else None,
                "dataStatus": row.get("dataStatus", "missing"),
                "isComparableSingleAirport": row.get("isComparableSingleAirport", True),
            }
        )

    is_est_2019 = row_2019.get("dataStatus") == "estimated"
    return {
        "airportCode": airport_code,
        "baselineYear": 2019,
        "baselineAvailable": True,
        "baselineValueMillions": val_2019,
        "note": (
            f"Indexed against estimated 2019 proxy ({val_2019}M = 2x arrivals); interpret with caution."
            if is_est_2019
            else f"Indexed against verified 2019 baseline ({val_2019}M = 100.0)."
        ),
        "comparisons": comparisons,
    }


def detect_anomalies(
    annual_series: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Detect statistical anomalies AND classify known reporting/scope limitations separately.
    """
    anomalies: list[dict[str, Any]] = []
    all_yoy: list[tuple[str, int, float]] = []

    present_hubs = [c for c in ALL_HUBS if any(r.get("airportCode") == c for r in annual_series)]
    for code in present_hubs:
        yoy_rows = compute_yoy_series(annual_series, code, strict_comparability=True)
        for item in yoy_rows:
            if item["passengersMillions"] is None:
                anomalies.append(
                    {
                        "airportCode": code,
                        "year": item["year"],
                        "category": "Statistical Anomaly",
                        "anomalyType": "Missing Observation",
                        "severity": "High",
                        "metricValue": None,
                        "explanation": "Passenger volume is null; excluded from denominators and growth chains.",
                    }
                )
            elif item["yoyGrowthPct"] is not None:
                all_yoy.append((code, item["year"], item["yoyGrowthPct"]))
                if item["yoyGrowthPct"] > 40.0 or item["yoyGrowthPct"] < -30.0:
                    anomalies.append(
                        {
                            "airportCode": code,
                            "year": item["year"],
                            "category": "Statistical Anomaly",
                            "anomalyType": "Base-Effect / Shock Spike",
                            "severity": "High" if item["yoyGrowthPct"] < -50.0 else "Moderate",
                            "metricValue": item["yoyGrowthPct"],
                            "explanation": (
                                f"Extreme YoY shift ({item['yoyGrowthPct']:+.1f}%) indicates pandemic contraction "
                                "or post-2021 low-base rebound distortion rather than steady-state growth."
                            ),
                        }
                    )

    for row in annual_series:
        if row.get("isComparableSingleAirport") is False:
            anomalies.append(
                {
                    "airportCode": row["airportCode"],
                    "year": row["year"],
                    "category": "Known Reporting Limitation",
                    "anomalyType": "Scope Break (Emirate-Wide Incl. Al Ain)",
                    "severity": "High",
                    "metricValue": row.get("totalPassengersMillions"),
                    "explanation": row.get("auditNote") or row.get("comparabilityFlag") or "Emirate-wide total.",
                }
            )
        elif row.get("isEstimatedOrDerived"):
            anomalies.append(
                {
                    "airportCode": row["airportCode"],
                    "year": row["year"],
                    "category": "Known Reporting Limitation",
                    "anomalyType": "Estimated / Backward-Derived Figure",
                    "severity": "Moderate",
                    "metricValue": row.get("totalPassengersMillions"),
                    "explanation": row.get("auditNote") or row.get("sourceQualityFlag") or "Estimated row.",
                }
            )

    if len(all_yoy) >= 4:
        values = [v for _, _, v in all_yoy]
        med = median(values)
        mad = median([abs(v - med) for v in values])
        if mad > 0:
            for code, yr, val in all_yoy:
                mod_z = 0.6745 * (val - med) / mad
                if abs(mod_z) > 3.5:
                    anomalies.append(
                        {
                            "airportCode": code,
                            "year": yr,
                            "category": "Statistical Anomaly",
                            "anomalyType": "MAD Statistical Outlier",
                            "severity": "Moderate",
                            "metricValue": round(mod_z, 2),
                            "explanation": (
                                f"Modified Z-score of {mod_z:.2f} exceeds ±3.5 threshold "
                                f"(median YoY {med:.1f}%)."
                            ),
                        }
                    )

    return anomalies


def evaluate_exploratory_forecast(
    annual_series: list[dict[str, Any]],
    airport_code: str,
    is_demo_mode: bool = True,
    min_year: int | None = None,
) -> dict[str, Any]:
    """
    Exploratory linear trend projection ONLY when statistically defensible:
      - Not demo mode
      - At least 4 comparable, non-derived observations (n >= 4)
      - Ordinary least-squares R^2 >= 0.70
    """
    valid_points = sorted(
        (
            r
            for r in annual_series
            if r.get("airportCode") == airport_code
            and r.get("totalPassengersMillions") is not None
            and r.get("isComparableSingleAirport", True) is not False
            and not r.get("isEstimatedOrDerived", False)
            and r.get("dataStatus") == "verified"
            and (min_year is None or r["year"] >= min_year)
        ),
        key=lambda r: r["year"],
    )

    if is_demo_mode:
        return {
            "airportCode": airport_code,
            "defensible": False,
            "sampleSize": len(valid_points),
            "rSquared": None,
            "nextYearForecastMillions": None,
            "reason": "Forecast suppressed: active dataset is in DEMO DATA mode.",
        }

    if len(valid_points) < 4:
        return {
            "airportCode": airport_code,
            "defensible": False,
            "sampleSize": len(valid_points),
            "rSquared": None,
            "nextYearForecastMillions": None,
            "reason": f"Forecast suppressed: only {len(valid_points)} verified comparable observations (n < 4).",
        }

    xs = [float(p["year"]) for p in valid_points]
    ys = [float(p["totalPassengersMillions"]) for p in valid_points]
    n = len(xs)
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    ss_xx = sum((x - mean_x) ** 2 for x in xs)
    ss_yy = sum((y - mean_y) ** 2 for y in ys)
    ss_xy = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))

    if ss_xx == 0 or ss_yy == 0:
        return {
            "airportCode": airport_code,
            "defensible": False,
            "sampleSize": n,
            "rSquared": 0.0,
            "nextYearForecastMillions": None,
            "reason": "Forecast suppressed: zero variance in series.",
        }

    slope = ss_xy / ss_xx
    intercept = mean_y - slope * mean_x
    r_sq = (ss_xy ** 2) / (ss_xx * ss_yy)

    if r_sq < 0.70:
        return {
            "airportCode": airport_code,
            "defensible": False,
            "sampleSize": n,
            "rSquared": round(r_sq, 3),
            "nextYearForecastMillions": None,
            "reason": f"Forecast suppressed: OLS R^2={r_sq:.3f} below 0.70 threshold due to structural break.",
        }

    next_yr = int(xs[-1]) + 1
    pred = max(0.0, round(slope * next_yr + intercept, 2))
    residuals = [y - (slope * x + intercept) for x, y in zip(xs, ys)]
    std_err = math.sqrt(sum(r ** 2 for r in residuals) / max(1, n - 2))

    return {
        "airportCode": airport_code,
        "defensible": True,
        "sampleSize": n,
        "rSquared": round(r_sq, 3),
        "slopePerYearMillions": round(slope, 2),
        "targetYear": next_yr,
        "nextYearForecastMillions": pred,
        "indicativeBandPlusMinusMillions": round(1.96 * std_err, 2),
        "reason": f"Exploratory OLS passes R^2={r_sq:.3f} (n={n}); assumes no shock or capacity limit.",
    }


def compute_v2_decision_scores(
    dataset: dict[str, Any],
    weights: dict[str, float] | None = None,
    strict_comparability: bool = True,
    missing_mode: str = "penalize_zero",
) -> list[dict[str, Any]]:
    """
    5-criterion empirical decision scoring across all UAE hubs present in dataset:
      scale, recovery, momentum, marketDepth, reliability
    Supports penalize_zero vs renormalize_available missingness handling.
    """
    w = dict(
        weights
        or {"scale": 30.0, "recovery": 20.0, "momentum": 15.0, "marketDepth": 20.0, "reliability": 15.0}
    )
    total_w = sum(w.values())
    if total_w <= 0:
        raise ValueError("Scoring weights must sum to a positive number.")

    annual = dataset.get("airportAnnualSeries", [])
    markets = dataset.get("destinationMarkets", [])
    routes = dataset.get("auhShjRouteMarkets", [])
    is_demo = bool(dataset.get("datasetMeta", {}).get("isDemoMode", True))
    hubs = [c for c in ALL_HUBS if any(r.get("airportCode") == c for r in annual)]

    raw_by_hub: dict[str, dict[str, Any]] = {}
    for code in hubs:
        rows = sorted((r for r in annual if r.get("airportCode") == code), key=lambda r: r["year"])
        eligible = [
            r
            for r in rows
            if r.get("totalPassengersMillions") is not None
            and (not strict_comparability or r.get("isComparableSingleAirport", True) is not False)
        ]
        latest = eligible[-1] if eligible else None
        latest_vol = latest["totalPassengersMillions"] if latest else None

        row_2019 = next((r for r in rows if r["year"] == 2019 and r.get("totalPassengersMillions")), None)
        rec_idx = (
            round((latest_vol / row_2019["totalPassengersMillions"]) * 100.0, 1)
            if (latest_vol is not None and row_2019)
            else None
        )

        yoy_series = compute_yoy_series(annual, code, strict_comparability=strict_comparability)
        steady_yoy_rows = [
            r
            for r in yoy_series
            if r["year"] >= 2023 and r["yoyGrowthPct"] is not None
        ]
        valid_yoy = steady_yoy_rows[-1]["yoyGrowthPct"] if steady_yoy_rows else None

        if code == "DXB":
            max_yr = max((m["year"] for m in markets if m.get("dxbPaxThousands") is not None), default=0)
            cor_rows = [m for m in markets if m["year"] == max_yr and m.get("dxbPaxThousands") is not None]
            cor_count = len(cor_rows)
            tier_cov = (50 if any(m.get("tier") == "GCC" for m in cor_rows) else 0) + (
                50 if any(m.get("tier") == "International" for m in cor_rows) else 0
            )
        elif code in {"AUH", "SHJ"}:
            cor_rows = [r for r in routes if r.get("airport") == code and r.get("passengers") is not None]
            cor_count = len(cor_rows)
            has_gcc = any("gcc" in str(r.get("name", "")).lower() or "saudi" in str(r.get("name", "")).lower() or "doha" in str(r.get("name", "")).lower() for r in cor_rows)
            has_intl = any(code == "AUH" and "gcc" not in str(r.get("name", "")).lower() for r in cor_rows)
            tier_cov = (50 if has_gcc else 0) + (50 if has_intl else 0)
        else:
            cor_count = 0
            tier_cov = 0

        non_derived = sum(
            1
            for r in rows
            if r.get("totalPassengersMillions") is not None
            and r.get("isComparableSingleAirport", True) is not False
            and not r.get("isEstimatedOrDerived", False)
        )
        recent_cov = sum(1 for yr in range(2019, 2025) if any(r["year"] == yr and r.get("totalPassengersMillions") is not None for r in rows))
        rel_score = round(((non_derived / len(rows)) * 60.0 + (recent_cov / 6.0) * 40.0), 1) if rows else 0.0

        raw_by_hub[code] = {
            "latestVol": latest_vol,
            "recovery": rec_idx,
            "momentum": valid_yoy,
            "corridorCount": cor_count,
            "tierCov": tier_cov,
            "reliability": rel_score,
            "refYear": latest["year"] if latest else 2024,
        }

    max_vol = max((raw_by_hub[c]["latestVol"] or 0.0) for c in hubs) if hubs else 1.0
    max_rec = max((raw_by_hub[c]["recovery"] or 0.0) for c in hubs) if hubs else 1.0
    max_yoy = max((max(0.0, raw_by_hub[c]["momentum"] or 0.0)) for c in hubs) if hubs else 1.0
    max_cor = max(1, max((raw_by_hub[c]["corridorCount"]) for c in hubs)) if hubs else 1

    scored = []
    for code in hubs:
        raw = raw_by_hub[code]
        crit: dict[str, float | None] = {
            "scale": round((raw["latestVol"] / max_vol) * 100.0, 1) if (raw["latestVol"] is not None and max_vol > 0) else None,
            "recovery": round((raw["recovery"] / max_rec) * 100.0, 1) if (raw["recovery"] is not None and max_rec > 0) else None,
            "momentum": round((max(0.0, raw["momentum"]) / max_yoy) * 100.0, 1) if (raw["momentum"] is not None and max_yoy > 0) else None,
            "marketDepth": round((raw["corridorCount"] / max_cor) * 60.0 + raw["tierCov"] * 0.4, 1),
            "reliability": raw["reliability"],
        }
        missing = [k for k, v in crit.items() if v is None]

        if missing_mode == "renormalize_available":
            avail_w = sum(w[k] for k, v in crit.items() if v is not None)
            composite = round(sum((v * w[k] / avail_w) for k, v in crit.items() if v is not None), 1) if avail_w > 0 else None
        else:
            composite = round(sum(((v or 0.0) * (w[k] / total_w)) for k, v in crit.items()), 1)

        scored.append(
            {
                "airportCode": code,
                "referenceYear": raw["refYear"],
                "compositeScore": composite,
                "rawMetrics": raw,
                "componentScores": crit,
                "missingDimensions": missing,
                "isDemoPlaceholder": is_demo,
            }
        )

    scored.sort(key=lambda s: s["compositeScore"] if s["compositeScore"] is not None else -1, reverse=True)
    for idx, item in enumerate(scored, start=1):
        item["rank"] = idx
    return scored


def compute_scenarios(
    dataset: dict[str, Any],
    strict_comparability: bool = True,
    missing_mode: str = "penalize_zero",
) -> list[dict[str, Any]]:
    results = []
    for sc in SCENARIO_PROFILES:
        ranked = compute_v2_decision_scores(
            dataset,
            weights=sc["weights"],
            strict_comparability=strict_comparability,
            missing_mode=missing_mode,
        )
        results.append(
            {
                "id": sc["id"],
                "name": sc["name"],
                "weights": sc["weights"],
                "topHub": ranked[0]["airportCode"] if ranked else None,
                "rankings": [
                    {"airportCode": r["airportCode"], "rank": r["rank"], "score": r["compositeScore"]}
                    for r in ranked
                ],
            }
        )
    return results


def compute_sensitivity_sweep(
    dataset: dict[str, Any],
    base_weights: dict[str, float],
    criterion: str,
    strict_comparability: bool = True,
    missing_mode: str = "penalize_zero",
) -> dict[str, Any]:
    other_keys = [k for k in base_weights if k != criterion]
    other_sum = sum(base_weights[k] for k in other_keys)
    points = []

    for w_pct in range(0, 105, 10):
        rem = 100.0 - w_pct
        sweep_w = dict(base_weights)
        sweep_w[criterion] = float(w_pct)
        for k in other_keys:
            sweep_w[k] = (base_weights[k] / other_sum) * rem if other_sum > 0 else rem / len(other_keys)
        ranked = compute_v2_decision_scores(
            dataset,
            weights=sweep_w,
            strict_comparability=strict_comparability,
            missing_mode=missing_mode,
        )
        points.append(
            {
                "weightPct": w_pct,
                "order": [r["airportCode"] for r in ranked],
                "scores": {r["airportCode"]: r["compositeScore"] for r in ranked},
            }
        )

    crossovers = []
    for i in range(1, len(points)):
        if points[i]["order"] != points[i - 1]["order"]:
            crossovers.append(
                {
                    "weightPct": points[i]["weightPct"],
                    "from": points[i - 1]["order"],
                    "to": points[i]["order"],
                }
            )

    return {"criterion": criterion, "points": points, "crossovers": crossovers}


def compute_transparent_scores(
    annual_series: list[dict[str, Any]],
    reference_year: int,
    weights: dict[str, float] | None = None,
    is_demo_mode: bool = True,
) -> list[dict[str, Any]]:
    """Backward-compatible scoring wrapper used by V1/V3 and existing tests."""
    w = weights or {"volume": 0.45, "yoy": 0.30, "transit": 0.25}
    total_w = sum(w.values())
    if total_w <= 0:
        raise ValueError("Scoring weights must sum to a positive number.")
    norm_w = {k: v / total_w for k, v in w.items()}

    rows = [r for r in annual_series if r.get("year") == reference_year]
    max_vol = max((r.get("totalPassengersMillions") or 0.0) for r in rows) if rows else 0.0
    max_yoy = max((r.get("yoyGrowthPct") or 0.0) for r in rows) if rows else 0.0
    max_tr = max((r.get("transitSharePct") or 0.0) for r in rows) if rows else 0.0

    scored = []
    for code in ("DXB", "AUH", "SHJ"):
        rec = next((r for r in rows if r.get("airportCode") == code), None)
        vol = rec.get("totalPassengersMillions") if rec else None
        yoy = rec.get("yoyGrowthPct") if rec else None
        tr = rec.get("transitSharePct") if rec else None

        missing_dims = []
        if vol is None:
            missing_dims.append("volume")
        if yoy is None:
            missing_dims.append("yoy")
        if tr is None:
            missing_dims.append("transit")

        vol_score = (vol / max_vol * 100.0) if (vol is not None and max_vol > 0) else 0.0
        yoy_score = (max(0.0, yoy) / max_yoy * 100.0) if (yoy is not None and max_yoy > 0) else 0.0
        tr_score = (tr / max_tr * 100.0) if (tr is not None and max_tr > 0) else 0.0

        composite = (
            vol_score * norm_w.get("volume", 0.0)
            + yoy_score * norm_w.get("yoy", 0.0)
            + tr_score * norm_w.get("transit", 0.0)
        )

        scored.append(
            {
                "airportCode": code,
                "referenceYear": reference_year,
                "compositeScore": None if len(missing_dims) == 3 else round(composite, 1),
                "componentScores": {
                    "volume": round(vol_score, 1) if vol is not None else None,
                    "yoy": round(yoy_score, 1) if yoy is not None else None,
                    "transit": round(tr_score, 1) if tr is not None else None,
                },
                "missingDimensions": missing_dims,
                "isDemoPlaceholder": is_demo_mode,
                "caveat": (
                    "DEMO STRUCTURAL SCORE ONLY — Do not treat as an empirical airport ranking."
                    if is_demo_mode
                    else (
                        f"Incomplete dimensions ({', '.join(missing_dims)}) treated as 0 contribution."
                        if missing_dims
                        else "All quantitative dimensions present."
                    )
                ),
            }
        )

    return scored


def compute_hub_summary(
    dataset: dict[str, Any],
    reference_year: int = 2024,
) -> dict[str, Any]:
    """Compute top-level executive summary dictionary cleanly separated from UI."""
    annual = dataset.get("airportAnnualSeries", [])
    is_demo = bool(dataset.get("datasetMeta", {}).get("isDemoMode", True))
    rows = [r for r in annual if r.get("year") == reference_year]
    valid_vols = [
        r["totalPassengersMillions"]
        for r in rows
        if r.get("totalPassengersMillions") is not None
        and r.get("isComparableSingleAirport", True) is not False
    ]
    total_m = round(sum(valid_vols), 2) if valid_vols else None

    return {
        "referenceYear": reference_year,
        "isDemoMode": is_demo,
        "totalUaePassengersMillions": total_m,
        "hubBreakdown": [
            {
                "airportCode": r["airportCode"],
                "passengersMillions": r.get("totalPassengersMillions"),
                "yoyGrowthPct": r.get("yoyGrowthPct"),
                "transitSharePct": r.get("transitSharePct"),
                "dataStatus": r.get("dataStatus"),
                "source": r.get("source"),
            }
            for r in rows
        ],
        "anomalies": detect_anomalies(annual),
        "transparentScores": compute_transparent_scores(
            annual, reference_year=reference_year, is_demo_mode=is_demo
        ),
    }
