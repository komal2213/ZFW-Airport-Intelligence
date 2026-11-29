"""Version 2 — Advanced Decision Intelligence Dashboard (Standalone Python, Port 8052)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from apps.dashboard_server import esc, serve_dashboard
from zfw_analytics.metrics import (
    ALL_HUBS,
    compute_2019_baseline_deltas,
    compute_scenarios,
    compute_sensitivity_sweep,
    compute_v2_decision_scores,
    compute_yoy_series,
    detect_anomalies,
    evaluate_exploratory_forecast,
)


def render_v2_page(dataset: dict[str, Any], query: dict[str, list[str]]) -> str:
    w_scale = float(query.get("w_scale", [query.get("w_vol", ["30"])[0]])[0])
    w_rec = float(query.get("w_rec", ["20"])[0])
    w_mom = float(query.get("w_mom", [query.get("w_yoy", ["15"])[0]])[0])
    w_mkt = float(query.get("w_mkt", ["20"])[0])
    w_rel = float(query.get("w_rel", [query.get("w_tr", ["15"])[0]])[0])
    strict_comp = query.get("strict", ["1"])[0] != "0"
    missing_mode = query.get("missing", ["penalize_zero"])[0]
    sweep_crit = query.get("sweep", ["scale"])[0]
    drill_hub = query.get("drill", ["DXB"])[0]
    if drill_hub not in ALL_HUBS:
        drill_hub = "DXB"

    weights = {
        "scale": w_scale,
        "recovery": w_rec,
        "momentum": w_mom,
        "marketDepth": w_mkt,
        "reliability": w_rel,
    }
    if sweep_crit not in weights:
        sweep_crit = "scale"

    is_demo = bool(dataset.get("datasetMeta", {}).get("isDemoMode", True))
    annual = dataset["airportAnnualSeries"]

    scores = compute_v2_decision_scores(
        dataset,
        weights=weights,
        strict_comparability=strict_comp,
        missing_mode=missing_mode,
    )
    scenarios = compute_scenarios(
        dataset,
        strict_comparability=strict_comp,
        missing_mode=missing_mode,
    )
    sensitivity = compute_sensitivity_sweep(
        dataset,
        base_weights=weights,
        criterion=sweep_crit,
        strict_comparability=strict_comp,
        missing_mode=missing_mode,
    )
    anomalies = detect_anomalies(annual)
    stat_anomalies = [a for a in anomalies if a.get("category") == "Statistical Anomaly"]
    report_limits = [a for a in anomalies if a.get("category") == "Known Reporting Limitation"]

    present_hubs = [c for c in ALL_HUBS if any(r.get("airportCode") == c for r in annual)]

    score_rows = "".join(
        f"<tr><td><strong>#{s['rank']}</strong></td>"
        f"<td><strong><a href='?drill={s['airportCode']}' style='color:#2563EB;text-decoration:none'>{esc(s['airportCode'])}</a></strong></td>"
        f"<td style='text-align:right;font-family:monospace;font-weight:700'>{esc(s['compositeScore'])}</td>"
        f"<td style='text-align:right;font-family:monospace'>{esc(s['rawMetrics']['latestVol'] or 'N/A')}M</td>"
        f"<td style='text-align:right;font-family:monospace'>{esc(s['rawMetrics']['recovery'] or 'N/A')}</td>"
        f"<td style='text-align:right;font-family:monospace'>{esc(s['rawMetrics']['momentum'] if s['rawMetrics']['momentum'] is not None else 'EXCLUDED')}</td>"
        f"<td>{esc(', '.join(s['missingDimensions']) or 'None')}</td></tr>"
        for s in scores
    )

    scenario_rows = "".join(
        f"<tr><td><strong>{esc(sc['name'])}</strong></td>"
        f"<td><strong>{esc(sc['topHub'])}</strong></td>"
        f"<td style='font-family:monospace;font-size:11px'>{esc(', '.join('#{} {} ({})'.format(r['rank'], r['airportCode'], r['score']) for r in sc['rankings']))}</td></tr>"
        for sc in scenarios
    )

    sens_rows = "".join(
        f"<tr><td style='font-family:monospace'>{p['weightPct']}%</td>"
        f"<td style='font-family:monospace'>{esc(' > '.join(p['order']))}</td>"
        f"<td style='font-family:monospace'>{esc(', '.join(f'{k}:{v}' for k, v in p['scores'].items()))}</td></tr>"
        for p in sensitivity["points"]
    )
    crossover_html = (
        "".join(
            f"<li>Weight {c['weightPct']}%: {' > '.join(c['from'])} shifted to {' > '.join(c['to'])}</li>"
            for c in sensitivity["crossovers"]
        )
        or "<li>No rank crossover swaps across 0%–100% weight sweep.</li>"
    )

    baseline_cards = []
    forecast_rows = []
    yoy_rows = []
    for code in present_hubs:
        b = compute_2019_baseline_deltas(annual, code)
        baseline_cards.append(
            f"<div class='subcard'><div class='kicker'>{code} · 2019 Baseline</div>"
            f"<div style='font-size:12px;margin-top:4px'>{esc(b['note'])}</div></div>"
        )
        fc_full = evaluate_exploratory_forecast(annual, code, is_demo_mode=is_demo)
        fc_post = evaluate_exploratory_forecast(annual, code, is_demo_mode=is_demo, min_year=2021)
        for label, fc in (("Full History", fc_full), ("Post-2021 Sub-Window", fc_post)):
            val_txt = (
                f"{fc.get('targetYear')}: {fc['nextYearForecastMillions']}M"
                if fc["nextYearForecastMillions"] is not None
                else "Suppressed"
            )
            forecast_rows.append(
                f"<tr><td><strong>{code}</strong></td><td>{label}</td>"
                f"<td>{'PASS' if fc['defensible'] else 'SUPPRESSED'}</td>"
                f"<td>{fc['sampleSize']}</td>"
                f"<td>{esc(fc['rSquared'] if fc['rSquared'] is not None else 'N/A')}</td>"
                f"<td style='font-family:monospace'>{esc(val_txt)}</td>"
                f"<td>{esc(fc['reason'])}</td></tr>"
            )
        for r in compute_yoy_series(annual, code, strict_comparability=strict_comp):
            pax_str = str(r["passengersMillions"]) if r["passengersMillions"] is not None else "NULL"
            yoy_str = f"{r['yoyGrowthPct']:+.2f}%" if r["yoyGrowthPct"] is not None else "N/A"
            yoy_rows.append(
                f"<tr><td><strong>{code}</strong></td><td>{r['year']}</td>"
                f"<td style='text-align:right;font-family:monospace'>{esc(pax_str)}</td>"
                f"<td style='text-align:right;font-family:monospace'>{esc(yoy_str)}</td>"
                f"<td>{esc(r['dataStatus']).upper()}</td>"
                f"<td>{esc(r['validityNote'])}</td></tr>"
            )

    # Drill-down rows
    drill_rows_html = ""
    if drill_hub == "DXB":
        dxb_rows = [m for m in dataset.get("destinationMarkets", []) if m.get("year") == 2023]
        drill_rows_html = "".join(
            f"<tr><td>#{int(m.get('rank') or 0)}</td><td>{esc(m['countryName'])}</td>"
            f"<td>{esc(m['tier'])}</td><td style='text-align:right;font-family:monospace'>{esc(round((m.get('totalPaxThousands') or 0)/1000, 2))}M</td></tr>"
            for m in dxb_rows
        )
    elif drill_hub in {"AUH", "SHJ"}:
        rt_rows = [r for r in dataset.get("auhShjRouteMarkets", []) if r.get("airport") == drill_hub]
        drill_rows_html = "".join(
            f"<tr><td>{esc(r['period'])}</td><td>{esc(r['name'])}</td>"
            f"<td>{esc(r['metricType'])}</td><td style='text-align:right;font-family:monospace'>{esc(int(r['passengers']) if r['passengers'] is not None else 'MISSING')}</td></tr>"
            for r in rt_rows
        )
    else:
        drill_rows_html = "<tr><td colspan='4'>RKT has zero published country or route records in the CSV bundle.</td></tr>"

    stat_html = "".join(
        f"<tr><td><strong>{esc(a['airportCode'])}</strong></td><td>{a['year']}</td><td>{esc(a['anomalyType'])}</td><td>{esc(a['explanation'])}</td></tr>"
        for a in stat_anomalies
    )
    limit_html = "".join(
        f"<tr><td><strong>{esc(l['airportCode'])}</strong></td><td>{l['year']}</td><td>{esc(l['anomalyType'])}</td><td>{esc(l['explanation'])}</td></tr>"
        for l in report_limits
    )

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ZFW Nexus V2 — Advanced Decision Intelligence</title>
  <style>
    body {{ margin:0; font-family:"Segoe UI", system-ui, sans-serif; background:#F4F6FA; color:#0F172A; }}
    header {{ background:#0F172A; color:#F8FAFC; padding:18px 32px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; }}
    .wrap {{ max-width:1280px; margin:0 auto; padding:24px; display:grid; gap:20px; }}
    .card {{ background:#FFFFFF; border:1px solid #DCE3EE; border-radius:10px; padding:18px; }}
    .subcard {{ background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; padding:12px; }}
    .grid4 {{ display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; }}
    table {{ width:100%; border-collapse:collapse; font-size:12px; }}
    th, td {{ padding:8px 10px; border-bottom:1px solid #E2E8F0; text-align:left; }}
    th {{ color:#475569; font-weight:600; }}
    .kicker {{ font-family:monospace; font-size:11px; color:#2563EB; font-weight:700; }}
    input, select {{ padding:4px 8px; border:1px solid #CBD5E1; border-radius:6px; font-size:12px; }}
    button {{ padding:6px 14px; background:#2563EB; color:#FFFFFF; border:none; border-radius:6px; cursor:pointer; font-weight:600; }}
    .exports a {{ color:#93C5FD; text-decoration:none; margin-left:14px; font-size:12px; font-family:monospace; }}
  </style>
</head>
<body>
  <header>
    <div>
      <h1 style="margin:0;font-size:20px;">ZFW Nexus · Version 2: Advanced Decision Intelligence</h1>
      <small style="color:#94A3B8">{esc(dataset['datasetMeta']['title'])}</small>
    </div>
    <div class="exports">
      <a href="/export/filtered.csv?drill={esc(drill_hub)}">Download CSV</a>
      <a href="/export/brief.md">Download Brief (.md)</a>
    </div>
  </header>
  <div class="wrap">
    <div class="card">
      <h2 style="margin-top:0;font-size:16px;">1. Dynamic Ranking &amp; Adjustable 5-Criterion Scoring Model</h2>
      <form method="get" style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12px;">
        <label>Scale <input name="w_scale" type="number" style="width:54px" value="{w_scale:g}" /></label>
        <label>Recovery <input name="w_rec" type="number" style="width:54px" value="{w_rec:g}" /></label>
        <label>Momentum <input name="w_mom" type="number" style="width:54px" value="{w_mom:g}" /></label>
        <label>Market <input name="w_mkt" type="number" style="width:54px" value="{w_mkt:g}" /></label>
        <label>Reliability <input name="w_rel" type="number" style="width:54px" value="{w_rel:g}" /></label>
        <label>Comparability
          <select name="strict">
            <option value="1" {'selected' if strict_comp else ''}>Strict Single-Airport (Exclude AUH 2023)</option>
            <option value="0" {'selected' if not strict_comp else ''}>Include Emirate-Wide AUH 2023</option>
          </select>
        </label>
        <label>Missing Rule
          <select name="missing">
            <option value="penalize_zero" {'selected' if missing_mode == 'penalize_zero' else ''}>Penalise Missing (0)</option>
            <option value="renormalize_available" {'selected' if missing_mode == 'renormalize_available' else ''}>Renormalise Available</option>
          </select>
        </label>
        <label>Sweep Criterion
          <select name="sweep">
            {''.join(f"<option value='{k}' {'selected' if sweep_crit == k else ''}>{k}</option>" for k in weights)}
          </select>
        </label>
        <input type="hidden" name="drill" value="{esc(drill_hub)}" />
        <button type="submit">Recalculate Model</button>
      </form>
      <table>
        <thead><tr><th>Rank</th><th>Hub</th><th style="text-align:right">Score</th><th style="text-align:right">Scale</th><th style="text-align:right">2019 Idx</th><th style="text-align:right">Post-Rec YoY</th><th>Missing</th></tr></thead>
        <tbody>{score_rows}</tbody>
      </table>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:16px;">2. Scenario Modelling Comparison &amp; Sensitivity Sweep ({esc(sweep_crit)})</h2>
      <table><thead><tr><th>Scenario Strategy</th><th>Top Hub</th><th>Full Ranking</th></tr></thead><tbody>{scenario_rows}</tbody></table>
      <h3 style="font-size:14px;margin-top:16px;">Rank Crossovers Detected</h3>
      <ul style="font-size:12px;margin:4px 0 12px;">{crossover_html}</ul>
      <table><thead><tr><th>Weight %</th><th>Order</th><th>Scores</th></tr></thead><tbody>{sens_rows}</tbody></table>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:16px;">3. 2019 Baseline Recovery &amp; Exploratory Forecasting Gate</h2>
      <div class="grid4" style="margin-bottom:14px;">{''.join(baseline_cards)}</div>
      <table><thead><tr><th>Hub</th><th>Window</th><th>Gate</th><th>n</th><th>R²</th><th>Forecast</th><th>Rationale</th></tr></thead><tbody>{''.join(forecast_rows)}</tbody></table>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:16px;">4. Hub -&gt; Country &amp; Route Drill-Down (Active: {esc(drill_hub)})</h2>
      <p style="font-size:12px;margin-top:0;">Inspect:
        {' · '.join(f"<a href='?drill={c}' style='color:#2563EB;font-family:monospace;font-weight:700'>{c}</a>" for c in present_hubs)}
      </p>
      <table><tbody>{drill_rows_html}</tbody></table>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:16px;">5. Statistical Anomalies vs. Known Reporting Limitations</h2>
      <h3 style="font-size:13px;color:#B45309;">Detected Statistical Anomalies</h3>
      <table><thead><tr><th>Hub</th><th>Year</th><th>Type</th><th>Explanation</th></tr></thead><tbody>{stat_html}</tbody></table>
      <h3 style="font-size:13px;color:#BE123C;margin-top:14px;">Known Reporting Limitations</h3>
      <table><thead><tr><th>Hub</th><th>Year</th><th>Limitation</th><th>Audit Note</th></tr></thead><tbody>{limit_html}</tbody></table>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:16px;">6. Valid Year-on-Year Ledger</h2>
      <table><thead><tr><th>Hub</th><th>Year</th><th style="text-align:right">Volume (M)</th><th style="text-align:right">Valid YoY</th><th>Status</th><th>Audit Note</th></tr></thead><tbody>{''.join(yoy_rows)}</tbody></table>
    </div>
  </div>
</body>
</html>"""


if __name__ == "__main__":
    serve_dashboard(8052, "ZFW Version 2 — Advanced Decision Intelligence", render_v2_page)
