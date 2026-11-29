"""Export utilities bridging Python analytical outputs and ZFW Nexus web dashboard."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def export_cleaned_json(dataset: dict[str, Any], output_path: str | Path) -> Path:
    """Write validated dataset JSON cleanly formatted for ZFW Nexus web import."""
    dest = Path(output_path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(dataset, indent=2), encoding="utf-8")
    return dest


def export_markdown_brief(summary: dict[str, Any], output_path: str | Path) -> Path:
    """Generate a transparent, evidence-bound Markdown executive brief."""
    dest = Path(output_path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    demo_banner = (
        "> **DEMO DATA NOTICE:** Underlying figures are illustrative structural placeholders.\n"
        if summary.get("isDemoMode")
        else "> **CUSTOM DATASET:** Computed from user-provided records.\n"
    )
    lines = [
        f"# ZFW Nexus Executive Brief (Reference Year {summary.get('referenceYear')})",
        "",
        demo_banner,
        f"- **Aggregate Non-Null UAE Hub Volume:** {summary.get('totalUaePassengersMillions')}M passengers",
        "",
        "## Hub Summary",
    ]
    for hub in summary.get("hubBreakdown", []):
        lines.append(
            f"- **{hub['airportCode']}**: {hub['passengersMillions']}M pax | "
            f"YoY: {hub['yoyGrowthPct']}% | Status: `{hub['dataStatus']}` ({hub['source']})"
        )

    lines.extend(["", "## Detected Anomalies & Missingness"])
    for anom in summary.get("anomalies", []):
        lines.append(
            f"- **{anom['airportCode']} ({anom['year']}) — {anom['anomalyType']}**: "
            f"{anom['explanation']}"
        )

    dest.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return dest
