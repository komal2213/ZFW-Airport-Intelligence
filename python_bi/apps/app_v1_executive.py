"""Version 1 — Executive Intelligence (Standalone Python Dashboard, Port 8051)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from apps.dashboard_server import esc, render_bar_svg, serve_dashboard
from zfw_analytics.metrics import compute_hub_summary, compute_yoy_series


def render_v1_page(dataset: dict[str, Any], query: dict[str, list[str]]) -> str:
    hub_filter = query.get("hub", ["ALL"])[0].upper()
    if hub_filter not in {"ALL", "DXB", "AUH", "SHJ"}:
        hub_filter = "ALL"

    years = sorted({r["year"] for r in dataset["airportAnnualSeries"]})
    ref_year = int(query.get("year", [str(2024 if 2024 in years else years[-1])])[0])
    summary = compute_hub_summary(dataset, reference_year=ref_year)
    annual = dataset["airportAnnualSeries"]

    demo_notice = (
        "<div class='banner'><strong>DEMO DATA PLACEHOLDER:</strong> Figures below validate pipeline structure and are not empirical findings.</div>"
        if summary["isDemoMode"]
        else "<div class='banner verified'><strong>LOCAL CSV DATASET ACTIVE:</strong> Loaded from data/raw_csv/.</div>"
    )

    hub_cards = []
    for h in summary["hubBreakdown"]:
        if hub_filter != "ALL" and h["airportCode"] != hub_filter:
            continue
        pax = f"{h['passengersMillions']:.1f}M" if h["passengersMillions"] is not None else "MISSING"
        yoy = f"{h['yoyGrowthPct']:+.1f}%" if h["yoyGrowthPct"] is not None else "N/A"
        hub_cards.append(
            f"""
            <div class="card">
              <div class="kicker">{esc(h['airportCode'])} · {esc(h['dataStatus']).upper()}</div>
              <div class="metric">{esc(pax)}</div>
              <div class="sub">YoY: {esc(yoy)} · Transit: {esc(h['transitSharePct'] or 'N/A')}%</div>
              <div class="source">{esc(h['source'])}</div>
            </div>
            """
        )

    rec_rows = []
    for rec in dataset.get("recommendations", []):
        rec_rows.append(
            f"<li><strong>{esc(rec['title'])}</strong> ({esc(rec['hubScope'])}) — {esc(rec['gatingCondition'])}</li>"
        )
    if not rec_rows:
        rec_rows.append("<li>Upload full JSON metadata or review raw CSV summary tables above.</li>")

    chart_svg = render_bar_svg(annual, hub_filter=hub_filter)

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ZFW Nexus V1 — Executive Intelligence</title>
  <style>
    body {{ margin:0; font-family: "Segoe UI", system-ui, sans-serif; background:#FAF6F0; color:#230E18; }}
    header {{ background:#230E18; color:#FAF6F0; padding:18px 32px; display:flex; justify-content:space-between; align-items:center; }}
    header h1 {{ margin:0; font-size:20px; font-weight:600; }}
    .wrap {{ max-width:1180px; margin:0 auto; padding:24px; }}
    .banner {{ background:#F4EAEB; border:1px solid #D9B0B6; padding:10px 16px; border-radius:8px; font-size:13px; margin-bottom:20px; }}
    .banner.verified {{ background:#EAF4EE; border-color:#A8CFB8; color:#1F4D34; }}
    .controls {{ display:flex; gap:10px; flex-wrap:wrap; margin-bottom:20px; align-items:center; }}
    .controls a {{ padding:7px 14px; border-radius:6px; text-decoration:none; font-size:12px; border:1px solid #D8CBB8; color:#230E18; background:#FFFDF9; }}
    .controls a.active {{ background:#4A1224; color:#FAF6F0; border-color:#4A1224; }}
    .grid {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:16px; margin-bottom:24px; }}
    .card {{ background:#FFFDF9; border:1px solid #E4D8CA; border-radius:10px; padding:18px; }}
    .kicker {{ font-size:11px; font-family:monospace; color:#874752; }}
    .metric {{ font-size:28px; font-weight:700; font-family:monospace; margin:8px 0 4px; }}
    .sub {{ font-size:12px; color:#5C444E; }}
    .source {{ font-size:11px; color:#6B535D; margin-top:10px; border-top:1px solid #EFE7DC; padding-top:8px; }}
    .btn {{ background:#D2B06B; color:#16080F; padding:8px 14px; border-radius:6px; text-decoration:none; font-size:12px; font-weight:600; }}
  </style>
</head>
<body>
  <header>
    <div>
      <h1>ZFW Nexus · Version 1: Executive Intelligence</h1>
      <small>Zafeer Fine Jewellery &amp; Watches — Strategic UAE Hub Overview</small>
    </div>
    <a class="btn" href="/export/brief.md">Export Brief (.md)</a>
  </header>
  <div class="wrap">
    {demo_notice}
    <div class="controls">
      <span>Hub Filter:</span>
      {''.join(f"<a href='?hub={c}&year={ref_year}' class='{'active' if hub_filter == c else ''}'>{c}</a>" for c in ('ALL', 'DXB', 'AUH', 'SHJ'))}
      <span style="margin-left:16px;">Year:</span>
      {''.join(f"<a href='?hub={hub_filter}&year={yr}' class='{'active' if ref_year == yr else ''}'>{yr}</a>" for yr in years)}
    </div>
    <div class="grid">{''.join(hub_cards)}</div>
    <div class="card" style="margin-bottom:24px;">
      <h2 style="margin-top:0;font-size:18px;">UAE Airport Passenger Trajectory (Millions)</h2>
      {chart_svg}
    </div>
    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Executive Decision Summaries (Evidence-Gated)</h2>
      <ul style="font-size:13px; line-height:1.6;">{''.join(rec_rows)}</ul>
    </div>
  </div>
</body>
</html>"""


if __name__ == "__main__":
    serve_dashboard(8051, "ZFW Version 1 — Executive Intelligence", render_v1_page)
