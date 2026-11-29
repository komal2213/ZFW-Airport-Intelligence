"""Shared Python HTTP server helper and SVG chart builders for ZFW BI Versions 1-3."""

from __future__ import annotations

import csv
import html
import io
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any, Callable
from urllib.parse import parse_qs, urlparse

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from zfw_analytics.exporter import export_markdown_brief
from zfw_analytics.loader import (
    load_cleaned_aistudio_bundle,
    load_csv_directory,
    load_json_dataset,
)
from zfw_analytics.metrics import compute_hub_summary

DEFAULT_DEMO_JSON = ROOT_DIR / "data" / "zfw_demo_dataset.json"
DEFAULT_CSV_DIR = ROOT_DIR / "data" / "raw_csv"
CLEANED_AISTUDIO_DIR = ROOT_DIR / "public" / "assets" / "aistudio"


def load_active_dataset() -> dict[str, Any]:
    """Prefer cleaned Unit 19 assets bundle or user CSV directory; fallback to demo JSON."""
    if (
        CLEANED_AISTUDIO_DIR.exists()
        and (CLEANED_AISTUDIO_DIR / "UAE_Airport_Annual_Passenger_Traffic_CLEANED_924ce9ea.csv").exists()
    ):
        return load_cleaned_aistudio_bundle(CLEANED_AISTUDIO_DIR)
    if DEFAULT_CSV_DIR.exists() and any(DEFAULT_CSV_DIR.glob("*.csv")):
        return load_csv_directory(DEFAULT_CSV_DIR)
    return load_json_dataset(DEFAULT_DEMO_JSON)


def esc(val: Any) -> str:
    return html.escape("" if val is None else str(val), quote=True)


def render_bar_svg(
    annual_series: list[dict[str, Any]],
    hub_filter: str = "ALL",
    bar_color: str = "#4A1224",
    accent_color: str = "#D2B06B",
    text_color: str = "#230E18",
    grid_color: str = "#E4D8CA",
) -> str:
    years = sorted({r["year"] for r in annual_series})
    hubs = ["DXB", "AUH", "SHJ", "RKT"] if hub_filter == "ALL" else [hub_filter]
    palette = {
        "DXB": bar_color,
        "AUH": accent_color,
        "SHJ": "#B5707B",
        "RKT": "#64748B",
    }

    vals = [
        r["totalPassengersMillions"]
        for r in annual_series
        if r["airportCode"] in hubs and r.get("totalPassengersMillions") is not None
    ]
    max_val = max(20.0, max(vals, default=20.0) * 1.12)
    w, h = 680, 250
    pl, pr, pt, pb = 48, 20, 20, 36
    pw, ph = w - pl - pr, h - pt - pb
    gw = pw / max(1, len(years))
    bw = min(22.0, (gw * 0.68) / max(1, len(hubs)))

    parts = [f'<svg viewBox="0 0 {w} {h}" width="100%" height="auto" role="img">']
    for frac in (0.0, 0.25, 0.5, 0.75, 1.0):
        tick = round(max_val * frac)
        y = pt + ph - frac * ph
        parts.append(
            f'<line x1="{pl}" y1="{y:.1f}" x2="{w - pr}" y2="{y:.1f}" '
            f'stroke="{grid_color}" stroke-dasharray="3 3" />'
        )
        parts.append(
            f'<text x="{pl - 8}" y="{y + 4:.1f}" text-anchor="end" '
            f'fill="{text_color}" font-size="11" font-family="monospace">{tick}M</text>'
        )

    for yi, yr in enumerate(years):
        gx = pl + yi * gw
        total_w = len(hubs) * bw + (len(hubs) - 1) * 4
        ox = gx + (gw - total_w) / 2
        for hi, code in enumerate(hubs):
            rec = next(
                (r for r in annual_series if r["year"] == yr and r["airportCode"] == code),
                None,
            )
            x = ox + hi * (bw + 4)
            val = rec.get("totalPassengersMillions") if rec else None
            if val is None:
                y = pt + ph - 14
                parts.append(
                    f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw:.1f}" height="14" '
                    f'fill="none" stroke="#B5707B" stroke-dasharray="3 2" />'
                )
            else:
                bh = max(2.0, (val / max_val) * ph)
                y = pt + ph - bh
                parts.append(
                    f'<rect x="{x:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{bh:.1f}" '
                    f'rx="2" fill="{palette.get(code, bar_color)}"><title>{code} {yr}: {val:.2f}M</title></rect>'
                )
        parts.append(
            f'<text x="{gx + gw / 2:.1f}" y="{h - 10}" text-anchor="middle" '
            f'fill="{text_color}" font-size="11" font-family="monospace">{yr}</text>'
        )

    parts.append("</svg>")
    return "".join(parts)


def make_handler(
    render_page: Callable[[dict[str, Any], dict[str, list[str]]], str],
) -> type[BaseHTTPRequestHandler]:
    class ZfwHandler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            query = parse_qs(parsed.query)
            dataset = load_active_dataset()

            if parsed.path == "/export/brief.md":
                summary = compute_hub_summary(dataset, reference_year=2024)
                tmp_path = ROOT_DIR / "python_bi" / ".tmp_brief.md"
                export_markdown_brief(summary, tmp_path)
                content = tmp_path.read_bytes()
                tmp_path.unlink(missing_ok=True)
                self.send_response(200)
                self.send_header("Content-Type", "text/markdown; charset=utf-8")
                self.send_header(
                    "Content-Disposition", 'attachment; filename="zfw_brief.md"'
                )
                self.end_headers()
                self.wfile.write(content)
                return

            if parsed.path == "/export/filtered.csv":
                hub_q = query.get("drill", ["ALL"])[0]
                buf = io.StringIO()
                writer = csv.writer(buf)
                writer.writerow(
                    ["airportCode", "year", "totalPassengersMillions", "yoyGrowthPct", "dataStatus", "auditNote"]
                )
                for row in dataset.get("airportAnnualSeries", []):
                    if hub_q != "ALL" and row.get("airportCode") != hub_q:
                        continue
                    writer.writerow([
                        row.get("airportCode"),
                        row.get("year"),
                        row.get("totalPassengersMillions"),
                        row.get("yoyGrowthPct"),
                        row.get("dataStatus"),
                        row.get("auditNote", ""),
                    ])
                payload_bytes = buf.getvalue().encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition", 'attachment; filename="zfw_filtered_annual.csv"')
                self.end_headers()
                self.wfile.write(payload_bytes)
                return

            body = render_page(dataset, query).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

    return ZfwHandler


def serve_dashboard(
    port: int,
    title: str,
    render_page: Callable[[dict[str, Any], dict[str, list[str]]], str],
) -> None:
    server = HTTPServer(("127.0.0.1", port), make_handler(render_page))
    print(f"{title} running at http://127.0.0.1:{port} (Press Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
