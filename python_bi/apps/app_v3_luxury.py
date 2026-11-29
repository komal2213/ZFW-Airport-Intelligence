"""Version 3 — ZFW Nexus | Signature Edition (Luxury Decision Intelligence, Port 8053)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from apps.dashboard_server import esc, render_bar_svg, serve_dashboard
from zfw_analytics.metrics import (
    compute_2019_baseline_deltas,
    compute_hub_summary,
    compute_v2_decision_scores,
    detect_anomalies,
    evaluate_exploratory_forecast,
)


def render_v3_page(dataset: dict[str, Any], query: dict[str, list[str]]) -> str:
    hub_filter = query.get("hub", ["ALL"])[0].upper()
    if hub_filter not in {"ALL", "DXB", "AUH", "SHJ", "RKT"}:
        hub_filter = "ALL"

    years = sorted({r["year"] for r in dataset["airportAnnualSeries"]})
    ref_year = int(query.get("year", [str(2024 if 2024 in years else years[-1])])[0])

    summary = compute_hub_summary(dataset, reference_year=ref_year)
    annual = dataset["airportAnnualSeries"]
    is_demo = summary["isDemoMode"]

    comparable_rows = [r for r in annual if r.get("isComparableSingleAirport", True) is not False]
    chart_svg = render_bar_svg(
        comparable_rows,
        hub_filter=hub_filter,
        bar_color="#0E1B2E",
        accent_color="#D2B06B",
        text_color="#0E1B2E",
        grid_color="rgba(200,164,93,0.22)",
    )

    total_ref = summary.get("totalUaePassengersMillions")
    hub_cards = []
    for h in summary["hubBreakdown"]:
        if hub_filter != "ALL" and h["airportCode"] != hub_filter:
            continue
        pax_val = h["passengersMillions"]
        pax = f"{pax_val:.2f}M" if pax_val is not None else "N/A"
        yoy = f"{h['yoyGrowthPct']:+.1f}%" if h["yoyGrowthPct"] is not None else "Suppressed"
        share_pct = (
            f"{(pax_val / total_ref) * 100:.1f}%"
            if (pax_val is not None and total_ref and total_ref > 0)
            else "N/A"
        )
        hub_cards.append(
            f"""
            <div class="glass-card">
              <div class="kicker">{esc(h['airportCode'])} · {esc(h['dataStatus']).upper()}</div>
              <div class="val">{esc(pax)}</div>
              <div class="meta">YoY: {esc(yoy)} · Share: {esc(share_pct)}</div>
              <div class="src">{esc(h['source'])}</div>
            </div>
            """
        )

    market_rows = []
    for m in dataset.get("destinationMarkets", []):
        if m.get("year") != (2023 if 2023 in {x.get("year") for x in dataset.get("destinationMarkets", [])} else ref_year):
            continue
        pax = f"{m['totalPaxThousands'] / 1000:.1f}M" if m.get("totalPaxThousands") is not None else "N/A"
        market_rows.append(
            f"<tr><td><span class='gold'>#{esc(m.get('rank') or '-')}</span> {esc(m['countryName'])}</td>"
            f"<td>{esc(m['tier'])}</td><td class='num'>{esc(pax)}</td>"
            f"<td>{esc(m['dataStatus']).upper()}</td></tr>"
        )

    scores = compute_v2_decision_scores(dataset, strict_comparability=True, missing_mode="penalize_zero")
    score_row_parts = []
    for s in scores:
        score_str = f"{s['compositeScore']:.1f}" if s["compositeScore"] is not None else "N/A"
        vol_val = s["rawMetrics"].get("latestVol")
        vol_str = f"{vol_val:.2f}M" if vol_val is not None else "N/A"
        score_row_parts.append(
            f"<tr><td class='gold'>#{esc(s['rank'] or '-')}</td><td><strong>{esc(s['airportCode'])}</strong></td>"
            f"<td class='num'>{esc(score_str)}</td><td class='num'>{esc(vol_str)}</td></tr>"
        )
    score_rows = "".join(score_row_parts)

    fc = evaluate_exploratory_forecast(annual, "DXB", is_demo_mode=is_demo, min_year=2021)
    b2019 = compute_2019_baseline_deltas(annual, "DXB")
    anomalies = detect_anomalies(annual)[:4]

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ZFW Nexus | Signature Edition — Luxury Decision Intelligence</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    * {{ box-sizing:border-box; }}
    body {{
      margin:0;
      font-family:"Plus Jakarta Sans", system-ui, sans-serif;
      color:#0E1B2E;
      background:#FAF6EF;
      min-height:100vh;
    }}
    .shell {{ display:flex; min-height:100vh; }}
    aside {{
      width:236px; background:#0E1B2E; color:#FAF6EF;
      padding:22px 16px; border-right:1px solid rgba(200,164,93,0.28);
      display:flex; flex-direction:column; gap:18px;
    }}
    .nav-item {{
      padding:9px 12px; border-radius:8px; font-size:12px; color:#CBD5E1;
      text-decoration:none; display:flex; gap:8px; align-items:center;
    }}
    .nav-item.active {{ background:#172C49; color:#FAF6EF; border:1px solid rgba(210,176,107,0.4); font-weight:600; }}
    .main {{ flex:1; min-width:0; }}
    header {{
      padding:18px 28px;
      border-bottom:1px solid rgba(200,164,93,0.25);
      background:rgba(255,253,249,0.9);
      backdrop-filter:blur(10px);
      display:flex; justify-content:space-between; align-items:center; gap:16px; flex-wrap:wrap;
    }}
    h1, h2 {{ font-family:"Cormorant Garamond", Georgia, serif; margin:0; font-weight:600; color:#0E1B2E; }}
    .wrap {{ max-width:1280px; margin:0 auto; padding:22px 28px; display:grid; gap:18px; }}
    .filters {{ display:flex; gap:8px; flex-wrap:wrap; align-items:center; }}
    .filters a {{
      padding:6px 12px; border-radius:7px; text-decoration:none; font-size:12px;
      font-family:"IBM Plex Mono", monospace;
      color:#4C5C72; border:1px solid rgba(200,164,93,0.32);
      background:#FFFDF9;
    }}
    .filters a.active {{ background:#0E1B2E; color:#D2B06B; border-color:#0E1B2E; font-weight:600; }}
    .grid {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:14px; }}
    .two-col {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(380px, 1fr)); gap:16px; }}
    .glass-card {{
      background:rgba(255,253,249,0.86);
      backdrop-filter:blur(12px);
      border:1px solid rgba(200,164,93,0.28);
      border-radius:12px; padding:18px;
      box-shadow:0 10px 28px rgba(14,27,46,0.05);
    }}
    .kicker {{ font-family:"IBM Plex Mono", monospace; font-size:11px; color:#5A7A68; letter-spacing:0.04em; }}
    .val {{ font-family:"IBM Plex Mono", monospace; font-size:28px; color:#0E1B2E; margin:8px 0 4px; font-weight:600; }}
    .meta {{ font-size:12px; color:#4C5C72; }}
    .src {{ margin-top:10px; padding-top:8px; border-top:1px solid #EAE2D3; font-size:11px; color:#64748B; }}
    .gold {{ color:#9A7938; font-family:"IBM Plex Mono", monospace; font-weight:600; }}
    table {{ width:100%; border-collapse:collapse; font-size:12px; }}
    th, td {{ padding:8px 6px; border-bottom:1px solid #EAE2D3; text-align:left; }}
    th {{ color:#5C6672; font-family:"IBM Plex Mono", monospace; font-size:11px; }}
    td.num {{ text-align:right; font-family:"IBM Plex Mono", monospace; }}
    .btn-navy {{
      padding:8px 16px; border-radius:8px; background:#0E1B2E; color:#D2B06B;
      text-decoration:none; font-size:12px; font-weight:600;
    }}
  </style>
</head>
<body>
  <div class="shell">
    <aside>
      <div>
        <div style="font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:600;color:#FAF6EF;">ZFW Nexus</div>
        <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;color:#D2B06B;letter-spacing:0.08em;">SIGNATURE EDITION · V3</div>
      </div>
      <nav style="display:grid;gap:4px;">
        <a class="nav-item active" href="#executive"><span style="color:#D2B06B;">01</span> Executive</a>
        <a class="nav-item" href="#airports"><span style="color:#D2B06B;">02</span> UAE Airports</a>
        <a class="nav-item" href="#markets"><span style="color:#D2B06B;">03</span> Global Markets</a>
        <a class="nav-item" href="#growth"><span style="color:#D2B06B;">04</span> Growth Intelligence</a>
        <a class="nav-item" href="#forecast"><span style="color:#D2B06B;">05</span> Forecast &amp; Anomalies</a>
        <a class="nav-item" href="#decision"><span style="color:#D2B06B;">06</span> Decision Studio</a>
        <a class="nav-item" href="#evidence"><span style="color:#D2B06B;">07</span> Data &amp; Evidence</a>
      </nav>
      <div style="margin-top:auto;font-size:11px;color:#94A3B8;border-top:1px solid rgba(200,164,93,0.2);padding-top:12px;">
        Luxury Decision Intelligence<br/>
        {'DEMO DATA' if is_demo else '4 CLEANED CSV SOURCES'}
      </div>
    </aside>

    <div class="main">
      <header>
        <div>
          <h1 style="font-size:24px;">ZFW Nexus | Signature Edition</h1>
          <span style="font-size:12px;color:#5A7A68;">Luxury Decision Intelligence · Warm Ivory &amp; Midnight Navy Terminal</span>
        </div>
        <a class="btn-navy" href="/export/brief.md">Export Executive Brief</a>
      </header>

      <div class="wrap">
        <div class="filters">
          {''.join(f"<a href='?hub={c}&year={ref_year}' class='{'active' if hub_filter == c else ''}'>{c}</a>" for c in ('ALL', 'DXB', 'AUH', 'SHJ', 'RKT'))}
          <span style="width:10px;"></span>
          {''.join(f"<a href='?hub={hub_filter}&year={yr}' class='{'active' if ref_year == yr else ''}'>{yr}</a>" for yr in years if yr >= 2019)}
        </div>

        <div id="executive" class="grid">{''.join(hub_cards)}</div>

        <div id="airports" class="two-col">
          <div class="glass-card">
            <h2 style="font-size:20px;margin-bottom:8px;">Comparable UAE Hub Trajectory</h2>
            {chart_svg}
          </div>
          <div id="decision" class="glass-card">
            <h2 style="font-size:20px;margin-bottom:8px;">Exploratory Decision-Support Ranking</h2>
            <table>
              <thead><tr><th>Rank</th><th>Hub</th><th style="text-align:right">Score</th><th style="text-align:right">Latest Comp.</th></tr></thead>
              <tbody>{score_rows}</tbody>
            </table>
            <p style="font-size:11px;color:#5C6672;margin-top:10px;">Exploratory aid only; verify luxury retail lease economics independently.</p>
          </div>
        </div>

        <div id="markets" class="two-col">
          <div class="glass-card">
            <h2 style="font-size:20px;margin-bottom:8px;">DXB Top Destination Markets (2023)</h2>
            <table>
              <thead><tr><th>Country</th><th>Tier</th><th style="text-align:right">Volume</th><th>Status</th></tr></thead>
              <tbody>{''.join(market_rows) or '<tr><td colspan="4">No destination rows available.</td></tr>'}</tbody>
            </table>
          </div>

          <div id="forecast" class="glass-card">
            <h2 style="font-size:20px;margin-bottom:8px;">2019 Recovery, Forecast Gate &amp; Audit</h2>
            <p style="font-size:12px;color:#334155;line-height:1.55;">
              <strong class="gold">2019 Baseline:</strong> {esc(b2019['note'])}<br />
              <strong class="gold">Forecast Gate:</strong> {esc(fc['reason'])}
            </p>
            <div style="margin-top:10px;border-top:1px solid #EAE2D3;padding-top:8px;">
              {''.join(f"<p style='font-size:11px;color:#4C5C72;margin:5px 0;'>• <strong>{esc(a['airportCode'])} ({a['year']})</strong>: {esc(a['anomalyType'])}</p>" for a in anomalies)}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>"""


if __name__ == "__main__":
    serve_dashboard(8053, "ZFW Version 3 — Luxury Decision Intelligence (Signature Edition)", render_v3_page)
