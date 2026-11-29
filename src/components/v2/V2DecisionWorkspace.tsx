import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Download,
  FileSpreadsheet,
  GitBranch,
  Globe2,
  LineChart,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import type {
  AggregatedMetrics,
  AirportCode,
  AuhShjRouteMarketRecord,
  MissingCriterionMode,
  ScoringCriterionKey,
  ScoringWeights,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import {
  BaselineRecoveryChart,
  GccBenchmarkBarChart,
  SensitivityCurveChart,
} from './V2Charts';

export type V2SectionId =
  | 'v2-scoring'
  | 'v2-sensitivity'
  | 'v2-growth'
  | 'v2-drilldown'
  | 'v2-audit';

interface V2DecisionWorkspaceProps {
  section: V2SectionId;
  onSelectSection: (s: V2SectionId) => void;
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  weights: ScoringWeights;
  onChangeWeights: (next: ScoringWeights) => void;
  strictComparability: boolean;
  onToggleStrictComparability: (val: boolean) => void;
  missingMode: MissingCriterionMode;
  onChangeMissingMode: (mode: MissingCriterionMode) => void;
  drilldownAirport: AirportCode;
  onSelectDrilldownAirport: (code: AirportCode) => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val: unknown): string {
  const text = val === null || val === undefined ? '' : String(val);
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function V2DecisionWorkspace({
  section,
  onSelectSection,
  dataset,
  analytics,
  weights,
  onChangeWeights,
  strictComparability,
  onToggleStrictComparability,
  missingMode,
  onChangeMissingMode,
  drilldownAirport,
  onSelectDrilldownAirport,
}: V2DecisionWorkspaceProps) {
  const v2 = analytics.v2Decision;
  const [sortKey, setSortKey] = useState<'rank' | 'scale' | 'recovery' | 'momentum' | 'reliability'>('rank');
  const [sweepCriterion, setSweepCriterion] = useState<ScoringCriterionKey>('scale');
  const [dxbCountryYear, setDxbCountryYear] = useState<number>(2023);
  const [auhSegment, setAuhSegment] = useState<
    '2023 (full year, arrivals)::region_of_origin' | '2022 (full year)::destination_airport' | '2021 (full year)::country_of_travel' | '2021 (full year)::destination_airport'
  >('2023 (full year, arrivals)::region_of_origin');
  const [annualFilterHub, setAnnualFilterHub] = useState<'ALL' | AirportCode>('ALL');

  const weightSum =
    weights.scale +
    weights.recovery +
    weights.momentum +
    weights.marketDepth +
    weights.reliability;

  const sortedScores = useMemo(() => {
    const list = [...(v2?.scoredHubs ?? [])];
    list.sort((a, b) => {
      if (sortKey === 'rank') return (a.rank ?? 99) - (b.rank ?? 99);
      if (sortKey === 'scale') {
        return (b.rawMetrics.latestVolumeMillions ?? -1) - (a.rawMetrics.latestVolumeMillions ?? -1);
      }
      if (sortKey === 'recovery') {
        return (b.rawMetrics.recoveryIndex2019 ?? -1) - (a.rawMetrics.recoveryIndex2019 ?? -1);
      }
      if (sortKey === 'momentum') {
        return (b.rawMetrics.latestValidYoYPct ?? -999) - (a.rawMetrics.latestValidYoYPct ?? -999);
      }
      return b.rawMetrics.comparableObservationRatioPct - a.rawMetrics.comparableObservationRatioPct;
    });
    return list;
  }, [v2?.scoredHubs, sortKey]);

  const handleOpenHubDrilldown = (code: AirportCode) => {
    onSelectDrilldownAirport(code);
    onSelectSection('v2-drilldown');
  };

  // Client-side filtered CSV and Analytical Summary exports
  const handleDownloadAnnualCsv = () => {
    const rows = dataset.airportAnnualSeries.filter(
      (r) =>
        (annualFilterHub === 'ALL' || r.airportCode === annualFilterHub) &&
        (!strictComparability || r.isComparableSingleAirport !== false)
    );
    const headers = [
      'airportCode',
      'year',
      'totalPassengersMillions',
      'yoyGrowthPct',
      'dataStatus',
      'comparabilityFlag',
      'sourceQualityFlag',
      'auditNote',
      'source',
    ];
    const lines = [
      headers.join(','),
      ...rows.map((r) =>
        headers.map((h) => escapeCsvCell((r as unknown as Record<string, unknown>)[h])).join(',')
      ),
    ];
    downloadFile(
      `zfw_v2_filtered_annual_${annualFilterHub}_${strictComparability ? 'strict' : 'exploratory'}.csv`,
      lines.join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadScoringCsv = () => {
    if (!v2) return;
    const headers = [
      'rank',
      'airportCode',
      'compositeScore',
      'latestVolumeMillions',
      'recoveryIndex2019',
      'latestValidYoYPct',
      'corridorEvidenceCount',
      'reliabilityScore',
      'missingDimensions',
      'caveat',
    ];
    const lines = [
      headers.join(','),
      ...v2.scoredHubs.map((s) =>
        [
          s.rank,
          s.airportCode,
          s.compositeScore,
          s.rawMetrics.latestVolumeMillions,
          s.rawMetrics.recoveryIndex2019,
          s.rawMetrics.latestValidYoYPct,
          s.rawMetrics.corridorEvidenceCount,
          s.rawMetrics.comparableObservationRatioPct,
          s.missingDimensions.join('; '),
          s.caveat,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    downloadFile(
      'zfw_v2_scoring_and_ranking.csv',
      lines.join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadCorridorsCsv = () => {
    const dxbHeaders = ['airport', 'year', 'rank', 'countryName', 'tier', 'passengersMillions', 'yoyGrowthPct', 'source'];
    const dxbLines = dataset.destinationMarkets.map((m) =>
      [
        'DXB',
        m.year,
        m.rank,
        m.countryName,
        m.tier,
        m.totalPaxThousands !== null ? (m.totalPaxThousands / 1000).toFixed(2) : '',
        m.yoyGrowthPct,
        m.source,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const routeLines = (dataset.auhShjRouteMarkets ?? []).map((r) =>
      [
        r.airport,
        r.period,
        r.metricType,
        r.name,
        '',
        r.passengers !== null ? (r.passengers / 1_000_000).toFixed(4) : '',
        '',
        r.source,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadFile(
      'zfw_v2_corridor_route_evidence.csv',
      [dxbHeaders.join(','), ...dxbLines, ...routeLines].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadMarkdownSummary = () => {
    if (!v2) return;
    const md = [
      '# ZFW Airport Expansion Intelligence — Version 2 Analytical Summary',
      '',
      `- **Dataset:** ${dataset.datasetMeta.title}`,
      `- **Comparability Mode:** ${strictComparability ? 'Strict Single-Airport Comparable (Excludes AUH 2023 Emirate-Wide)' : 'Exploratory (Includes AUH 2023 Emirate-Wide with Caveat)'}`,
      `- **Missing-Dimension Handling:** ${missingMode}`,
      `- **Active Weights:** Scale ${weights.scale} | Recovery ${weights.recovery} | Momentum ${weights.momentum} | Market Depth ${weights.marketDepth} | Reliability ${weights.reliability}`,
      '',
      '## 1. Dynamic Airport Ranking',
      '| Rank | Hub | Composite Score | Latest Vol (M) | 2019 Recovery | Valid YoY | Missing Dimensions |',
      '| :--- | :--- | ---: | ---: | ---: | ---: | :--- |',
      ...v2.scoredHubs.map(
        (s) =>
          `| #${s.rank ?? '-'} | ${s.airportCode} | ${s.compositeScore ?? 'N/A'} | ${s.rawMetrics.latestVolumeMillions ?? 'N/A'} | ${s.rawMetrics.recoveryIndex2019 ?? 'N/A'} | ${s.rawMetrics.latestValidYoYPct !== null ? `${s.rawMetrics.latestValidYoYPct}%` : 'N/A'} | ${s.missingDimensions.join(', ') || 'None'} |`
      ),
      '',
      '## 2. Scenario Strategy Comparison',
      ...v2.scenarios.map(
        (sc) =>
          `- **${sc.name}:** Top Hub **${sc.topHub}** (${sc.rankings.map((r) => `#${r.rank} ${r.airportCode}=${r.score}`).join(', ')})`
      ),
      '',
      '## 3. Dual-Window Exploratory Forecasting Gate',
      ...v2.dualWindowForecasts.map(
        (f) =>
          `- **${f.airportCode} [${f.windowLabel}]:** ${f.defensible ? `PASS (n=${f.sampleSize}, R²=${f.rSquared}, ${f.targetYear} -> ${f.nextYearForecastMillions}M ±${f.indicativeBandPlusMinusMillions}M)` : `SUPPRESSED (${f.reason})`}`
      ),
      '',
      '## 4. Reporting Limitations & Caveats Preserved',
      ...v2.reportingLimitations.map(
        (l) => `- **${l.airportCode} (${l.year}) — ${l.anomalyType}:** ${l.explanation}`
      ),
    ].join('\n');

    downloadFile('zfw_v2_decision_intelligence_summary.md', md, 'text/markdown;charset=utf-8');
  };

  const activeMatrix = v2?.sensitivityByCriterion[sweepCriterion];

  return (
    <div className="space-y-6 text-slate-900">
      {/* Persistent Governance Controls Strip for V2 */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => onToggleStrictComparability(!strictComparability)}
            className={`px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer whitespace-nowrap ${
              strictComparability
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }`}
          >
            {strictComparability
              ? 'Comparability Guardrail: Strict Single-Airport (AUH 2023 Excluded)'
              : 'Exploratory Mode: AUH 2023 Emirate-Wide Included (22.4M)'}
          </button>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeMissingMode('penalize_zero')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                missingMode === 'penalize_zero'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Penalise Missing (0)
            </button>
            <button
              type="button"
              onClick={() => onChangeMissingMode('renormalize_available')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                missingMode === 'renormalize_available'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Renormalise Available Metrics
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-mono text-slate-800">4 UAE Hubs: DXB · AUH · SHJ · RKT</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={handleDownloadMarkdownSummary}
            className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 font-medium cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export V2 Summary (.md)</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: Dynamic Ranking, Weighted Scoring & Scenario Modelling */}
      {section === 'v2-scoring' && v2 && (
        <div className="space-y-6">
          {/* Interactive Weight Configuration */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Interactive Multi-Criteria Decision Weighting
                  </h2>
                  <p className="text-xs text-slate-500">
                    Weights normalise automatically to 100%; missing criteria respect your selected missingness rule
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-600">
                Raw Sum: {weightSum} pts · Normalised to 100.0%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
              {v2.criterionDefinitions.map((def) => {
                const rawVal = weights[def.key];
                const normPct = weightSum > 0 ? ((rawVal / weightSum) * 100).toFixed(1) : '0.0';
                return (
                  <label
                    key={def.key}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2 block"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">{def.label}</span>
                      <span className="font-mono text-xs tabular-nums text-blue-700 font-semibold">
                        {normPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={rawVal}
                      onChange={(e) =>
                        onChangeWeights({
                          ...weights,
                          [def.key]: Number(e.target.value),
                        })
                      }
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                    <p className="text-[11px] text-slate-500 leading-snug">{def.sourceBasis}</p>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-slate-500 mr-1">Apply Strategy Preset:</span>
              {v2.scenarios
                .filter((s) => s.id !== 'custom-active')
                .map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onChangeWeights(sc.weights)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 hover:text-blue-900 font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {sc.name.split('·')[1]?.trim() ?? sc.name}
                  </button>
                ))}
            </div>
          </section>

          {/* Dynamic Airport Comparison & Ranking Table */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Dynamic UAE Airport Comparison &amp; Ranking
                </h2>
                <p className="text-xs text-slate-500">
                  Click any sort dimension or drill directly into country &amp; route evidence per airport
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                {(
                  [
                    ['rank', 'Composite Score'],
                    ['scale', 'Latest Volume'],
                    ['recovery', '2019 Recovery'],
                    ['momentum', 'Valid YoY %'],
                    ['reliability', 'Reliability'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSortKey(k)}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      sortKey === k
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3">Rank</th>
                    <th className="py-2.5 px-3">Airport</th>
                    <th className="py-2.5 px-3 text-right">Composite</th>
                    <th className="py-2.5 px-3 text-right">Latest Vol (M)</th>
                    <th className="py-2.5 px-3 text-right">2019 Index</th>
                    <th className="py-2.5 px-3 text-right">Post-Rec YoY</th>
                    <th className="py-2.5 px-3 text-right">Market Depth</th>
                    <th className="py-2.5 px-3 text-right">Reliability</th>
                    <th className="py-2.5 px-3">Methodological Caveat</th>
                    <th className="py-2.5 pl-3 text-right">Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedScores.map((s) => (
                    <tr key={s.airportCode} className="hover:bg-slate-50/80">
                      <td className="py-3.5 pr-3 font-mono font-bold text-slate-900 tabular-nums">
                        #{s.rank ?? '-'}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="font-mono font-semibold text-blue-700">
                          {s.airportCode}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Ref {s.referenceYear}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {s.compositeScore !== null ? s.compositeScore.toFixed(1) : 'N/A'}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {s.rawMetrics.latestVolumeMillions !== null
                          ? `${s.rawMetrics.latestVolumeMillions.toFixed(2)}M`
                          : 'N/A'}
                        <span className="block text-[10px] text-slate-400">
                          Norm {s.componentScores.scale ?? '0'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {s.rawMetrics.recoveryIndex2019 !== null
                          ? s.rawMetrics.recoveryIndex2019.toFixed(1)
                          : 'ABSENT'}
                        <span className="block text-[10px] text-slate-400">
                          Norm {s.componentScores.recovery ?? 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {s.rawMetrics.latestValidYoYPct !== null
                          ? `${s.rawMetrics.latestValidYoYPct > 0 ? '+' : ''}${s.rawMetrics.latestValidYoYPct.toFixed(2)}%`
                          : 'EXCLUDED'}
                        <span className="block text-[10px] text-slate-400">
                          Norm {s.componentScores.momentum ?? 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {s.rawMetrics.corridorEvidenceCount} rows
                        <span className="block text-[10px] text-slate-400">
                          Norm {s.componentScores.marketDepth}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {s.rawMetrics.comparableObservationRatioPct.toFixed(1)}
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 max-w-xs leading-relaxed">
                        {s.caveat}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenHubDrilldown(s.airportCode)}
                          className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium cursor-pointer whitespace-nowrap"
                        >
                          <span>Drill Down</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Scenario Modelling Strategy Matrix */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GitBranch className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Scenario Modelling: Alternative Airport-Selection Strategies
                  </h2>
                  <p className="text-xs text-slate-500">
                    Compares how strategic ZFW priorities alter hub scores and #2 / #3 challenger positioning
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4">Strategy Scenario</th>
                    <th className="py-2.5 px-3">Weight Profile (S / R / M / D / A)</th>
                    <th className="py-2.5 px-3 text-right">DXB</th>
                    <th className="py-2.5 px-3 text-right">AUH</th>
                    <th className="py-2.5 px-3 text-right">SHJ</th>
                    <th className="py-2.5 px-3 text-right">RKT</th>
                    <th className="py-2.5 pl-3">Strategic Decision Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {v2.scenarios.map((sc) => {
                    const getRankScore = (code: AirportCode) =>
                      sc.rankings.find((r) => r.airportCode === code);
                    return (
                      <tr
                        key={sc.id}
                        className={sc.id === 'custom-active' ? 'bg-blue-50/50' : ''}
                      >
                        <td className="py-3 pr-4">
                          <span className="font-semibold text-slate-900">{sc.name}</span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            {sc.objective}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                          {`${sc.weights.scale} / ${sc.weights.recovery} / ${sc.weights.momentum} / ${sc.weights.marketDepth} / ${sc.weights.reliability}`}
                        </td>
                        {(['DXB', 'AUH', 'SHJ', 'RKT'] as AirportCode[]).map((code) => {
                          const cell = getRankScore(code);
                          return (
                            <td
                              key={code}
                              className="py-3 px-3 text-right font-mono tabular-nums"
                            >
                              <span className="font-semibold text-slate-900">
                                {cell?.score?.toFixed(1) ?? 'N/A'}
                              </span>
                              <span className="block text-[10px] text-slate-500">
                                Rank #{cell?.rank ?? '-'}
                              </span>
                            </td>
                          );
                        })}
                        <td className="py-3 pl-3 text-slate-600 max-w-xs">
                          {sc.rationaleNote}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: Weight Sensitivity & Crossover Analysis */}
      {section === 'v2-sensitivity' && v2 && activeMatrix && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Weight Sensitivity Analysis &amp; Rank-Crossover Detection
                </h2>
                <p className="text-xs text-slate-500">
                  Sweeps the chosen criterion weight from 0% to 100% while holding the other four criteria proportional
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                {v2.criterionDefinitions.map((def) => (
                  <button
                    key={def.key}
                    type="button"
                    onClick={() => setSweepCriterion(def.key)}
                    className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      sweepCriterion === def.key
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {def.label.split('(')[0].trim()}
                  </button>
                ))}
              </div>
            </div>

            <SensitivityCurveChart
              matrix={activeMatrix}
              activeWeightPct={
                weightSum > 0
                  ? Math.round((weights[sweepCriterion] / weightSum) * 100)
                  : 20
              }
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Detected Rank-Switching Thresholds ({activeMatrix.label})
                </h3>
                <p className="text-xs text-slate-600">
                  {activeMatrix.leaderInvariantAcrossSweep
                    ? 'Rank #1 leader remains invariant across the full 0%–100% weight sweep.'
                    : 'Rank #1 leader changes depending on criterion weight — review crossover threshold carefully.'}
                </p>
                {activeMatrix.crossovers.length === 0 ? (
                  <p className="text-xs font-mono text-emerald-700 pt-1">
                    Zero rank order swaps detected across 0%–100% weight range.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                    {activeMatrix.crossovers.map((ev) => (
                      <li key={ev.weightPct} className="font-mono text-[11px]">
                        • {ev.description}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900 mb-2">
                  Sweep Checkpoint Matrix
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-1.5 pr-3">Weight</th>
                        <th className="py-1.5 px-2 text-right">DXB</th>
                        <th className="py-1.5 px-2 text-right">AUH</th>
                        <th className="py-1.5 px-2 text-right">SHJ</th>
                        <th className="py-1.5 pl-2 text-right">RKT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 font-mono tabular-nums text-[11px]">
                      {activeMatrix.points
                        .filter((p) => p.weightPct % 20 === 0)
                        .map((p) => (
                          <tr key={p.weightPct}>
                            <td className="py-1.5 pr-3 font-semibold">{p.weightPct}%</td>
                            {(['DXB', 'AUH', 'SHJ', 'RKT'] as AirportCode[]).map((code) => (
                              <td key={code} className="py-1.5 px-2 text-right">
                                {p.scores[code]?.toFixed(1) ?? 'N/A'}{' '}
                                <span className="text-slate-400">(#{p.ranks[code]})</span>
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: Valid YoY, 2019 Baseline & Exploratory Forecast Gate */}
      {section === 'v2-growth' && v2 && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Pre-Pandemic 2019 Baseline Indexing (2019 = 100.0)
              </h2>
              <p className="text-xs text-slate-500">
                Missing 2019 values (RKT) and estimated 2019 proxies (AUH 21.2M = 2× 10.6M arrivals) are disclosed transparently
              </p>
            </div>

            <BaselineRecoveryChart
              baselines={analytics.baseline2019}
              includeNonComparableAuh2023={!strictComparability}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {analytics.baseline2019.map((b) => {
                const latestComp = [...b.comparisons]
                  .reverse()
                  .find((c) => strictComparability ? c.isComparableSingleAirport : true);
                return (
                  <div
                    key={b.airportCode}
                    className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-900">
                        {b.airportCode}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {b.baselineAvailable
                          ? `2019: ${b.baselineValueMillions}M (${b.baselineStatus})`
                          : '2019 ABSENT'}
                      </span>
                    </div>
                    <div className="font-mono text-lg font-semibold tabular-nums text-blue-700">
                      {latestComp?.recoveryIndex2019Eq100 !== null &&
                      latestComp?.recoveryIndex2019Eq100 !== undefined
                        ? `Index ${latestComp.recoveryIndex2019Eq100} (${latestComp.year})`
                        : 'Unavailable'}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{b.note}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Dual-Window Exploratory Forecasting Gate */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <LineChart className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Exploratory Forecasting Gate (Full-Series vs. Post-2021 Sub-Window)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Permits OLS trend projection ONLY where comparable non-derived n ≥ 4 and R² ≥ 0.70, with explicit rebound-slope caution
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3">Hub</th>
                    <th className="py-2.5 px-3">Evaluation Window</th>
                    <th className="py-2.5 px-3">Gate</th>
                    <th className="py-2.5 px-3 text-right">n</th>
                    <th className="py-2.5 px-3 text-right">OLS R²</th>
                    <th className="py-2.5 px-3 text-right">Next-Year Indicative</th>
                    <th className="py-2.5 pl-3">Assumptions &amp; Statistical Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {v2.dualWindowForecasts.map((f, idx) => (
                    <tr key={`${f.airportCode}-${idx}`}>
                      <td className="py-3 pr-3 font-mono font-semibold text-slate-900">
                        {f.airportCode}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{f.windowLabel}</td>
                      <td className="py-3 px-3 font-mono text-[11px] font-semibold">
                        <span
                          className={
                            f.defensible ? 'text-amber-700' : 'text-rose-700'
                          }
                        >
                          {f.defensible ? 'EXPLORATORY PASS' : 'SUPPRESSED'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {f.sampleSize}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {f.rSquared !== null ? f.rSquared.toFixed(3) : 'N/A'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        {f.nextYearForecastMillions !== null
                          ? `${f.targetYear}: ${f.nextYearForecastMillions}M (±${f.indicativeBandPlusMinusMillions}M)`
                          : 'Suppressed'}
                      </td>
                      <td className="py-3 pl-3 text-slate-600 max-w-md space-y-1">
                        <p>{f.reason}</p>
                        {f.assumptionsAndLimitations.length > 0 && (
                          <p className="text-[11px] text-slate-500">
                            Assumption: {f.assumptionsAndLimitations[0]}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Valid Year-on-Year Series Table */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Valid Year-on-Year Annual Traffic Ledger (All 4 UAE Hubs)
              </h2>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                {(['ALL', 'DXB', 'AUH', 'SHJ', 'RKT'] as const).map((hub) => (
                  <button
                    key={hub}
                    type="button"
                    onClick={() => setAnnualFilterHub(hub)}
                    className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                      annualFilterHub === hub
                        ? 'bg-white text-slate-900 font-semibold shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    {hub}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Hub</th>
                    <th className="py-2 px-3">Year</th>
                    <th className="py-2 px-3 text-right">Volume (M)</th>
                    <th className="py-2 px-3 text-right">Valid YoY %</th>
                    <th className="py-2 px-3">Status / Comparability</th>
                    <th className="py-2 pl-3">Provenance &amp; Audit Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.airportAnnualSeries
                    .filter((r) => annualFilterHub === 'ALL' || r.airportCode === annualFilterHub)
                    .map((r, i) => (
                      <tr
                        key={`${r.airportCode}-${r.year}-${i}`}
                        className={
                          r.isComparableSingleAirport === false ? 'bg-rose-50/40' : ''
                        }
                      >
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">
                          {r.airportCode}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">{r.year}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                          {r.totalPassengersMillions !== null
                            ? r.totalPassengersMillions.toFixed(2)
                            : 'NULL'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {r.yoyGrowthPct !== null
                            ? `${r.yoyGrowthPct > 0 ? '+' : ''}${r.yoyGrowthPct.toFixed(2)}%`
                            : 'N/A (Gap / Excluded)'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">
                          <span
                            className={
                              r.isComparableSingleAirport === false
                                ? 'text-rose-700 font-semibold'
                                : r.dataStatus === 'estimated'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }
                          >
                            {r.isComparableSingleAirport === false
                              ? 'NON-COMPARABLE'
                              : r.dataStatus.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-slate-600 max-w-md">
                          {r.auditNote || r.source}
                          {r.verifiedReferenceValueMillion ? (
                            <span className="block text-[11px] font-mono text-blue-700 mt-0.5">
                              Primary operator check: {r.verifiedReferenceValueMillion}M
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 4: Interactive Hub -> Country -> Route Drill-Down & GCC Opportunity */}
      {section === 'v2-drilldown' && (
        <div className="space-y-6">
          {/* Interactive Hub Drill-Down Panel */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Airport -&gt; Country &amp; Route Evidence Drill-Down
                </h2>
                <p className="text-xs text-slate-500">
                  Strictly preserves reporting periods and metric types without mixing arrivals, routes, or destination countries
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
                {(['DXB', 'AUH', 'SHJ', 'RKT'] as AirportCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onSelectDrilldownAirport(code)}
                    className={`px-3 py-1.5 rounded-md font-mono font-semibold cursor-pointer transition-colors ${
                      drilldownAirport === code
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {drilldownAirport === 'DXB' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs">
                  <span>
                    <strong>DXB Top Destination Countries:</strong> Selected top-ranked markets published for 2018, 2022, and 2023 (Saudi Arabia #2 highlights strong GCC corridor anchor; Russia &amp; Germany tied #6 in 2023).
                  </span>
                  <div className="flex items-center gap-1">
                    {[2018, 2022, 2023].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setDxbCountryYear(yr)}
                        className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                          dxbCountryYear === yr
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Rank</th>
                        <th className="py-2 px-3">Destination Country</th>
                        <th className="py-2 px-3">Market Tier</th>
                        <th className="py-2 px-3 text-right">Passengers (M)</th>
                        <th className="py-2 px-3 text-right">Valid YoY %</th>
                        <th className="py-2 pl-3">Audit Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dataset.destinationMarkets
                        .filter((m) => m.year === dxbCountryYear)
                        .map((m, idx) => (
                          <tr key={`${m.countryName}-${idx}`}>
                            <td className="py-2.5 pr-3 font-mono tabular-nums font-semibold">
                              #{m.rank ?? '-'}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {m.countryName}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-blue-700">
                              {m.tier}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                              {m.totalPaxThousands !== null
                                ? `${(m.totalPaxThousands / 1000).toFixed(2)}M`
                                : 'NULL'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {m.yoyGrowthPct !== null
                                ? `${m.yoyGrowthPct > 0 ? '+' : ''}${m.yoyGrowthPct.toFixed(1)}%`
                                : 'N/A (Gap)'}
                            </td>
                            <td className="py-2.5 pl-3 text-slate-600">{m.notes}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {drilldownAirport === 'AUH' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs">
                  <span>
                    <strong>AUH Partitioned Evidence:</strong> Cleaned records mix arrivals, country of travel, and destination airport across years—select ONE strictly comparable slice at a time.
                  </span>
                  <select
                    value={auhSegment}
                    onChange={(e) => setAuhSegment(e.target.value as typeof auhSegment)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs text-slate-900"
                  >
                    <option value="2023 (full year, arrivals)::region_of_origin">
                      2023 · Region of Origin (Arrivals)
                    </option>
                    <option value="2022 (full year)::destination_airport">
                      2022 · Top Destination Airports
                    </option>
                    <option value="2021 (full year)::country_of_travel">
                      2021 · Country of Travel
                    </option>
                    <option value="2021 (full year)::destination_airport">
                      2021 · Top Destination Airports
                    </option>
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Corridor / Origin</th>
                        <th className="py-2 px-3">Metric Type</th>
                        <th className="py-2 px-3 text-right">Passengers</th>
                        <th className="py-2 pl-3">Source &amp; Audit Caveat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(dataset.auhShjRouteMarkets ?? [])
                        .filter((r) => {
                          const [period, metric] = auhSegment.split('::');
                          return r.airport === 'AUH' && r.period === period && r.metricType === metric;
                        })
                        .map((r: AuhShjRouteMarketRecord, i: number) => (
                          <tr key={`${r.name}-${i}`}>
                            <td className="py-2.5 pr-3 font-medium text-slate-900">{r.name}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                              {r.metricType}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                              {r.passengers !== null ? r.passengers.toLocaleString() : 'NULL'}
                            </td>
                            <td className="py-2.5 pl-3 text-slate-600">
                              {r.source} {r.auditNote ? `— ${r.auditNote}` : ''}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {drilldownAirport === 'SHJ' && (
              <div className="space-y-4">
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-950">
                  <strong>SHJ Partial Route Disclosure:</strong> Sharjah Airport Authority does not publish a full annual route table in open sources; available records cover only Jul–Aug 2023 with ranks 2nd–5th lacking individual passenger counts.
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Period</th>
                      <th className="py-2 px-3">Route / List</th>
                      <th className="py-2 px-3 text-right">Passengers</th>
                      <th className="py-2 pl-3">Audit Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(dataset.auhShjRouteMarkets ?? [])
                      .filter((r) => r.airport === 'SHJ')
                      .map((r, i) => (
                        <tr key={`${r.name}-${i}`}>
                          <td className="py-2.5 pr-3 font-mono">{r.period}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{r.name}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                            {r.passengers !== null ? r.passengers.toLocaleString() : 'MISSING (Blank)'}
                          </td>
                          <td className="py-2.5 pl-3 text-slate-600">{r.auditNote}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {drilldownAirport === 'RKT' && (
              <div className="p-5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                <p className="font-semibold text-slate-900">
                  RKT (Ras Al Khaimah International) — Corridor Evidence Unavailable
                </p>
                <p>
                  No country-of-origin or route-level CSV records exist for RKT in the integrated datasets. Annual passenger figures show 0.50M (2013), an unrecorded gap across 2014–2021, backward-derived estimates in 2022 (0.33M) and 2023 (0.52M), and 0.66M reported in 2024.
                </p>
              </div>
            )}
          </section>

          {/* GCC & International Market Opportunity Benchmark */}
          {dataset.gccBenchmark2023 && dataset.gccBenchmark2023.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <Globe2 className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    GCC &amp; Middle East Regional Opportunity Context (2023 Total Passenger Benchmark)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Exploratory comparison only: JED/RUH/IST totals include substantial domestic &amp; religious (Hajj/Umrah) traffic; AUH combines Al Ain
                  </p>
                </div>
              </div>

              <GccBenchmarkBarChart rows={dataset.gccBenchmark2023} />

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 px-3">Airport</th>
                      <th className="py-2 px-3 text-right">2023 Total (M)</th>
                      <th className="py-2 px-3">Comparability &amp; Audit Note</th>
                      <th className="py-2 pl-3">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.gccBenchmark2023.map((g) => (
                      <tr key={g.rank2023} className={g.isUaeHub ? 'bg-blue-50/40' : ''}>
                        <td className="py-2.5 pr-3 font-mono font-semibold">#{g.rank2023}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {g.airportName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                          {g.totalPassengers2023Million.toFixed(2)}M
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{g.auditNote}</td>
                        <td className="py-2.5 pl-3 text-slate-500">{g.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* SECTION 5: Data Quality, Anomaly Separation, Methodology & Downloads */}
      {section === 'v2-audit' && v2 && (
        <div className="space-y-6">
          {/* Downloadable Summaries & Filtered Datasets */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-blue-600" />
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Downloadable Analytical Summaries &amp; Filtered CSV Datasets
                </h2>
                <p className="text-xs text-slate-500">
                  Exports reflect active comparability rules, current custom weights, and cleaned provenance flags
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <button
                type="button"
                onClick={handleDownloadAnnualCsv}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left space-y-1 cursor-pointer transition-colors"
              >
                <span className="font-semibold text-slate-900 flex items-center justify-between">
                  Filtered Annual Traffic CSV
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                </span>
                <span className="block text-[11px] text-slate-500">
                  Respects current comparability &amp; hub filter
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadScoringCsv}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left space-y-1 cursor-pointer transition-colors"
              >
                <span className="font-semibold text-slate-900 flex items-center justify-between">
                  Dynamic Scoring &amp; Rank CSV
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                </span>
                <span className="block text-[11px] text-slate-500">
                  Exports active weighted criteria scores
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCorridorsCsv}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left space-y-1 cursor-pointer transition-colors"
              >
                <span className="font-semibold text-slate-900 flex items-center justify-between">
                  Country &amp; Route Evidence CSV
                  <Download className="w-3.5 h-3.5 text-blue-600" />
                </span>
                <span className="block text-[11px] text-slate-500">
                  DXB top countries + AUH/SHJ segments
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadMarkdownSummary}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-900 hover:bg-slate-800 text-left space-y-1 cursor-pointer transition-colors text-white"
              >
                <span className="font-semibold flex items-center justify-between">
                  Full Decision Brief (.md)
                  <Download className="w-3.5 h-3.5 text-blue-300" />
                </span>
                <span className="block text-[11px] text-slate-300">
                  Rankings, scenarios, forecasts &amp; caveats
                </span>
              </button>
            </div>
          </section>

          {/* Distinct Panels: Statistical Anomalies vs Known Reporting Limitations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  A. Statistically Detected Anomalies ({v2.detectedAnomalies.length})
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Quantitative pandemic shocks, base-effect spikes (&gt;40% / &lt;-30% YoY), and missing cells computed directly from series values
              </p>
              <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
                {v2.detectedAnomalies.map((a, i) => (
                  <div key={i} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-slate-900">
                        {a.airportCode} · {a.year} — {a.anomalyType}
                      </span>
                      <span className="text-amber-700">{a.severity}</span>
                    </div>
                    <p className="text-slate-600">{a.explanation}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  B. Known Reporting &amp; Scope Limitations ({v2.reportingLimitations.length})
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Structural data caveats documented in DATA_AUDIT_SUMMARY &amp; CLEANING_LOG (distinct from mathematical anomalies)
              </p>
              <div className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
                {v2.reportingLimitations.map((l, i) => (
                  <div key={i} className="py-2.5 space-y-0.5">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-slate-900">
                        {l.airportCode} · {l.year} — {l.anomalyType}
                      </span>
                      <span className="text-rose-700">{l.severity}</span>
                    </div>
                    <p className="text-slate-600">{l.explanation}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Data Audit Summary Table */}
          {dataset.dataAuditSummary && dataset.dataAuditSummary.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Integrated CSV File Audit Ledger
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Cleaned Source File</th>
                      <th className="py-2 px-3 text-right">Rows</th>
                      <th className="py-2 px-3">Identified Issues</th>
                      <th className="py-2 pl-3">Governance Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.dataAuditSummary.map((row) => (
                      <tr key={row.file}>
                        <td className="py-2.5 pr-3 font-mono font-medium text-slate-900">
                          {row.file}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {row.rows}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{row.issues}</td>
                        <td className="py-2.5 pl-3 text-slate-700">{row.handlingDecision}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Methods, Formulas & Assumptions Reference */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Analytical Methods, Mathematical Formulas &amp; Assumptions
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {dataset.methodologyNotes.map((m) => (
                <div
                  key={m.id}
                  className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                >
                  <h3 className="font-semibold text-slate-900">{m.title}</h3>
                  <p className="text-slate-600">{m.summary}</p>
                  {m.formulaOrRule && (
                    <div className="p-2 rounded bg-white border border-slate-200 font-mono text-[11px] text-blue-800">
                      {m.formulaOrRule}
                    </div>
                  )}
                  <ul className="space-y-1 text-slate-600">
                    {m.points.map((pt, idx) => (
                      <li key={idx}>• {pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
