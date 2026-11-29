"""Dataset loading, CSV preservation, and strict schema validation for ZFW BI."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any

VALID_STATUSES = {"demo", "verified", "estimated", "missing"}
VALID_AIRPORTS = {"DXB", "AUH", "SHJ", "RKT"}


class DatasetValidationError(ValueError):
    """Raised when an input CSV or JSON dataset fails ZFW schema validation."""


def _parse_optional_float(raw: Any) -> float | None:
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    text = str(raw).strip()
    if text == "" or text.lower() in {"na", "n/a", "null", "none", "missing", "-"}:
        return None
    cleaned = text.replace(",", "").replace("%", "")
    try:
        return float(cleaned)
    except ValueError as exc:
        raise DatasetValidationError(f"Invalid numeric value: {raw!r}") from exc


def _map_airport_code(raw_name: str) -> str | None:
    upper = raw_name.upper()
    if "DXB" in upper or "DUBAI" in upper:
        return "DXB"
    if "AUH" in upper or "ABU DHABI" in upper:
        return "AUH"
    if "SHJ" in upper or "SHARJAH" in upper:
        return "SHJ"
    if "RKT" in upper or "RAS AL KHAIMAH" in upper:
        return "RKT"
    return None


def load_json_dataset(path: str | Path) -> dict[str, Any]:
    """Load and validate a ZFW Nexus JSON dataset without modifying source files."""
    target = Path(path)
    if not target.exists():
        raise DatasetValidationError(f"Dataset file not found: {target}")

    try:
        payload = json.loads(target.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise DatasetValidationError(f"Malformed JSON in {target.name}: {exc}") from exc

    required_keys = {
        "datasetMeta",
        "airportProfiles",
        "airportAnnualSeries",
        "destinationMarkets",
        "sourceRegistry",
    }
    missing_keys = required_keys - set(payload.keys())
    if missing_keys:
        raise DatasetValidationError(
            f"Missing required top-level keys: {sorted(missing_keys)}"
        )

    for idx, row in enumerate(payload.get("airportAnnualSeries", [])):
        code = row.get("airportCode")
        if code not in VALID_AIRPORTS:
            raise DatasetValidationError(
                f"airportAnnualSeries[{idx}].airportCode invalid: {code!r}"
            )
        status = row.get("dataStatus")
        if status not in VALID_STATUSES:
            raise DatasetValidationError(
                f"airportAnnualSeries[{idx}].dataStatus invalid: {status!r}"
            )
        if not isinstance(row.get("year"), int):
            raise DatasetValidationError(
                f"airportAnnualSeries[{idx}].year must be an integer"
            )

    return payload


def load_cleaned_aistudio_bundle(assets_dir: str | Path) -> dict[str, Any]:
    """
    Ingest the official Unit 19 CLEANED CSV files cleanly without altering originals.
    Preserves AUH 2023 non-comparable scope flag, RKT derived flags, and undisclosed SHJ nulls.
    """
    folder = Path(assets_dir)
    uae_csv = folder / "UAE_Airport_Annual_Passenger_Traffic_CLEANED_924ce9ea.csv"
    gcc_csv = folder / "GCC_Top_Airports_Ranking_2023_CLEANED_20940181.csv"
    dxb_csv = folder / "DXB_Top_Destination_Countries_CLEANED_5794a4e4.csv"
    auh_shj_csv = folder / "AUH_SHJ_Top_Routes_and_Markets_CLEANED_57934490.csv"
    audit_csv = folder / "DATA_AUDIT_SUMMARY_22830ac9.csv"

    if not uae_csv.exists():
        raise DatasetValidationError(f"Cleaned annual CSV missing: {uae_csv}")

    annual_series: list[dict[str, Any]] = []
    years_seen: set[int] = set()

    with uae_csv.open("r", encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            code = _map_airport_code(row.get("airport", ""))
            yr_str = (row.get("year") or "").strip()
            if not code or not yr_str.isdigit():
                continue
            yr = int(yr_str)
            years_seen.add(yr)
            pax_m = _parse_optional_float(row.get("total_passengers_million"))
            yoy_pct = _parse_optional_float(row.get("yoy_change_pct"))
            comp_flag = row.get("comparability_flag", "")
            qual_flag = row.get("source_quality_flag", "")
            audit_note = row.get("audit_note", "")

            is_non_comp = comp_flag.upper().startswith("NOT DIRECTLY COMPARABLE")
            is_est = (
                "estimated" in qual_flag.lower()
                or "derived" in qual_flag.lower()
                or "estimated" in audit_note.lower()
                or "derived" in audit_note.lower()
            )
            status = "missing" if pax_m is None else ("estimated" if (is_est or is_non_comp) else "verified")

            annual_series.append(
                {
                    "airportCode": code,
                    "airportLabel": row.get("airport", code),
                    "year": yr,
                    "totalPassengersMillions": pax_m,
                    "internationalSharePct": None,
                    "transitSharePct": None,
                    "yoyGrowthPct": yoy_pct,
                    "dataStatus": status,
                    "source": row.get("source", uae_csv.name),
                    "confidenceNote": audit_note or qual_flag,
                    "comparabilityFlag": comp_flag,
                    "sourceQualityFlag": qual_flag,
                    "auditNote": audit_note,
                    "isComparableSingleAirport": not is_non_comp,
                    "isEstimatedOrDerived": is_est,
                    "externalPrimarySourceCheck": row.get("external_primary_source_check", ""),
                    "verifiedReferenceValueMillion": _parse_optional_float(
                        row.get("verified_reference_value_million")
                    ),
                }
            )

    destination_markets: list[dict[str, Any]] = []
    if dxb_csv.exists():
        with dxb_csv.open("r", encoding="utf-8-sig", newline="") as handle:
            dxb_rows = list(csv.DictReader(handle))
        lookup = {}
        for r in dxb_rows:
            if (r.get("year") or "").isdigit():
                lookup[(r.get("country", "").strip().lower(), int(r["year"]))] = _parse_optional_float(
                    r.get("passengers_million")
                )
        for r in dxb_rows:
            yr_s = (r.get("year") or "").strip()
            country = (r.get("country") or "").strip()
            if not yr_s.isdigit() or not country:
                continue
            yr = int(yr_s)
            pax_m = _parse_optional_float(r.get("passengers_million"))
            prev_m = lookup.get((country.lower(), yr - 1))
            yoy = (
                round(((pax_m - prev_m) / prev_m) * 100.0, 1)
                if (pax_m is not None and prev_m is not None and prev_m > 0)
                else None
            )
            pax_k = round(pax_m * 1000.0, 1) if pax_m is not None else None
            destination_markets.append(
                {
                    "countryCode": country[:3].upper(),
                    "countryName": country,
                    "region": "GCC" if country.lower() == "saudi arabia" else "International",
                    "tier": "GCC" if country.lower() == "saudi arabia" else "International",
                    "year": yr,
                    "rank": _parse_optional_float(r.get("rank")),
                    "totalPaxThousands": pax_k,
                    "yoyGrowthPct": yoy,
                    "dxbPaxThousands": pax_k,
                    "auhPaxThousands": None,
                    "shjPaxThousands": None,
                    "dataStatus": "missing" if pax_k is None else "verified",
                    "source": r.get("source", dxb_csv.name),
                    "notes": r.get("audit_note", ""),
                }
            )

    auh_shj_routes: list[dict[str, Any]] = []
    if auh_shj_csv.exists():
        with auh_shj_csv.open("r", encoding="utf-8-sig", newline="") as handle:
            for r in csv.DictReader(handle):
                auh_shj_routes.append(
                    {
                        "airport": (r.get("airport") or "AUH").strip().upper(),
                        "period": r.get("period", ""),
                        "metricType": r.get("metric_type", ""),
                        "name": r.get("name", ""),
                        "passengers": _parse_optional_float(r.get("passengers")),
                        "source": r.get("source", ""),
                        "sourceQualityFlag": r.get("source_quality_flag", ""),
                        "comparabilityFlag": r.get("comparability_flag", ""),
                        "auditNote": r.get("audit_note", ""),
                    }
                )

    gcc_benchmark: list[dict[str, Any]] = []
    if gcc_csv.exists():
        with gcc_csv.open("r", encoding="utf-8-sig", newline="") as handle:
            for r in csv.DictReader(handle):
                rk = r.get("rank_2023", "").strip()
                pax_m = _parse_optional_float(r.get("total_passengers_2023_million"))
                if rk.isdigit() and pax_m is not None:
                    gcc_benchmark.append(
                        {
                            "rank2023": int(rk),
                            "airportName": r.get("airport", ""),
                            "city": r.get("city", ""),
                            "totalPassengers2023Million": pax_m,
                            "source": r.get("source", ""),
                            "comparabilityFlag": r.get("comparability_flag", ""),
                            "auditNote": r.get("audit_note", ""),
                        }
                    )

    data_audit: list[dict[str, Any]] = []
    if audit_csv.exists():
        with audit_csv.open("r", encoding="utf-8-sig", newline="") as handle:
            for r in csv.DictReader(handle):
                data_audit.append(dict(r))

    return {
        "datasetMeta": {
            "datasetId": "zfw-cleaned-unit19-bundle-v2",
            "title": "UAE Aviation Intelligence — Integrated Cleaned CSV Bundle (DXB · AUH · SHJ · RKT)",
            "isDemoMode": False,
            "preparedBy": "ZFW Python Cleaned CSV Pipeline",
            "schemaVersion": "2.0.0",
            "lastUpdated": "2026-09",
            "coverageYears": sorted(years_seen),
            "disclaimer": (
                "Computed from cleaned UAE CSV files. AUH 2023 emirate-wide scope flags, "
                "RKT derived rows, and undisclosed SHJ route counts are preserved without fabrication."
            ),
        },
        "airportProfiles": [],
        "airportAnnualSeries": annual_series,
        "destinationMarkets": destination_markets,
        "auhShjRouteMarkets": auh_shj_routes,
        "gccBenchmark2023": gcc_benchmark,
        "dataAuditSummary": data_audit,
        "sourceRegistry": [
            {
                "id": "src-cleaned-bundle",
                "sourceName": uae_csv.name,
                "publisher": "Cleaned Unit 19 Aviation Sources",
                "coverageScope": "DXB, AUH, SHJ, RKT annual traffic + DXB countries + AUH/SHJ routes + GCC 2023",
                "yearsCovered": f"{min(years_seen)}–{max(years_seen)}" if years_seen else "2024",
                "updateCadence": "Static Audit Snapshot",
                "reliabilityTier": "Secondary / Operator Release",
                "reportingCaveats": "Preserved verbatim on disk.",
                "dataStatus": "verified",
            }
        ],
        "recommendations": [],
        "methodologyNotes": [],
    }


def load_csv_directory(csv_dir: str | Path) -> dict[str, Any]:
    """
    Inspect and ingest raw airport CSV files from a local folder without modifying originals.
    """
    folder = Path(csv_dir)
    if not folder.exists() or not folder.is_dir():
        raise DatasetValidationError(f"CSV directory does not exist: {folder}")

    csv_files = sorted(folder.glob("*.csv"))
    if not csv_files:
        raise DatasetValidationError(
            f"No CSV files found in {folder}. Place your raw ZFW CSV files there."
        )

    annual_records: list[dict[str, Any]] = []
    market_records: list[dict[str, Any]] = []
    source_entries: list[dict[str, Any]] = []
    years_seen: set[int] = set()

    for csv_path in csv_files:
        inferred_hub = _map_airport_code(csv_path.stem)

        with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            if not reader.fieldnames:
                raise DatasetValidationError(f"CSV file {csv_path.name} has no header row.")
            rows = list(reader)

        source_entries.append(
            {
                "id": f"csv-{csv_path.stem}",
                "sourceName": csv_path.name,
                "publisher": "User-Provided Local CSV",
                "coverageScope": f"Columns: {', '.join(reader.fieldnames)}",
                "yearsCovered": "Derived from CSV rows",
                "updateCadence": "Static CSV Snapshot",
                "reliabilityTier": "Primary Official",
                "reportingCaveats": "Preserved verbatim on disk; missing cells retained as null.",
                "dataStatus": "verified",
            }
        )

        for raw_row in rows:
            lowered = {k.strip().lower(): v for k, v in raw_row.items() if k}
            year_raw = lowered.get("year") or lowered.get("yr")
            if not year_raw or not str(year_raw).strip().isdigit():
                continue
            year_val = int(str(year_raw).strip())
            years_seen.add(year_val)

            country_val = (
                lowered.get("country")
                or lowered.get("countryname")
                or lowered.get("destination")
                or lowered.get("market")
            )
            if country_val and country_val.strip():
                pax_m = _parse_optional_float(lowered.get("passengers_million"))
                pax_k = (
                    round(pax_m * 1000.0, 1)
                    if pax_m is not None
                    else _parse_optional_float(
                        lowered.get("totalpaxthousands")
                        or lowered.get("pax_thousands")
                        or lowered.get("passengers_thousands")
                        or lowered.get("passengers")
                    )
                )
                market_records.append(
                    {
                        "countryCode": country_val.strip()[:3].upper(),
                        "countryName": country_val.strip(),
                        "region": (lowered.get("region") or "Unspecified").strip(),
                        "tier": "GCC"
                        if country_val.strip().lower() == "saudi arabia"
                        or (lowered.get("tier") or "").strip().upper() == "GCC"
                        else "International",
                        "year": year_val,
                        "totalPaxThousands": pax_k,
                        "yoyGrowthPct": _parse_optional_float(lowered.get("yoy_pct")),
                        "dxbPaxThousands": pax_k if inferred_hub == "DXB" else _parse_optional_float(lowered.get("dxb")),
                        "auhPaxThousands": _parse_optional_float(lowered.get("auh")),
                        "shjPaxThousands": _parse_optional_float(lowered.get("shj")),
                        "dataStatus": "missing" if pax_k is None else "verified",
                        "source": lowered.get("source") or csv_path.name,
                        "notes": lowered.get("audit_note") or "Ingested from local CSV without synthetic interpolation.",
                    }
                )
            else:
                hub_raw = (
                    lowered.get("airportcode")
                    or lowered.get("airport")
                    or lowered.get("hub")
                    or inferred_hub
                )
                hub_code = _map_airport_code(str(hub_raw or ""))
                if not hub_code or hub_code not in VALID_AIRPORTS:
                    continue
                pax_m = _parse_optional_float(
                    lowered.get("total_passengers_million")
                    or lowered.get("totalpassengersmillions")
                    or lowered.get("passengers_millions")
                    or lowered.get("pax_m")
                    or lowered.get("passengers")
                )
                if pax_m is not None and pax_m > 5000:
                    pax_m = round(pax_m / 1_000_000.0, 3)

                comp_flag = lowered.get("comparability_flag", "")
                qual_flag = lowered.get("source_quality_flag", "")
                audit_note = lowered.get("audit_note", "")
                is_non_comp = comp_flag.upper().startswith("NOT DIRECTLY COMPARABLE")
                is_est = (
                    "estimated" in qual_flag.lower()
                    or "derived" in qual_flag.lower()
                    or "estimated" in audit_note.lower()
                    or "derived" in audit_note.lower()
                )

                annual_records.append(
                    {
                        "airportCode": hub_code,
                        "year": year_val,
                        "totalPassengersMillions": pax_m,
                        "internationalSharePct": _parse_optional_float(
                            lowered.get("internationalsharepct") or lowered.get("intl_pct")
                        ),
                        "transitSharePct": _parse_optional_float(
                            lowered.get("transitsharepct") or lowered.get("transit_pct")
                        ),
                        "yoyGrowthPct": _parse_optional_float(
                            lowered.get("yoy_change_pct")
                            or lowered.get("yoygrowthpct")
                            or lowered.get("yoy_pct")
                        ),
                        "dataStatus": "missing"
                        if pax_m is None
                        else ("estimated" if (is_est or is_non_comp) else "verified"),
                        "source": lowered.get("source") or csv_path.name,
                        "confidenceNote": audit_note or "Ingested from raw CSV file; null values preserved.",
                        "comparabilityFlag": comp_flag,
                        "sourceQualityFlag": qual_flag,
                        "auditNote": audit_note,
                        "isComparableSingleAirport": not is_non_comp,
                        "isEstimatedOrDerived": is_est,
                    }
                )

    return {
        "datasetMeta": {
            "datasetId": f"zfw-csv-ingest-{len(csv_files)}",
            "title": f"Local CSV Ingestion ({len(csv_files)} files)",
            "isDemoMode": False,
            "preparedBy": "ZFW Python CSV Loader",
            "schemaVersion": "2.0.0",
            "lastUpdated": "Local CSV Snapshot",
            "coverageYears": sorted(years_seen) if years_seen else [2024],
            "disclaimer": "Ingested directly from local CSV files. Missing values remain null.",
        },
        "airportProfiles": [],
        "airportAnnualSeries": annual_records,
        "destinationMarkets": market_records,
        "sourceRegistry": source_entries,
        "recommendations": [],
        "methodologyNotes": [],
    }
