import { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, LineChart, Scale } from 'lucide-react';
import type {
  AggregatedMetrics,
  AirportCode,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { DataStatusIndicator } from '../ui/DataStatusIndicator';

interface AdvancedAnalyticsSuiteProps {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
}

export function AdvancedAnalyticsSuite({
  dataset,
  analytics,
}: AdvancedAnalyticsSuiteProps) {
  const [weightVol, setWeightVol] = useState(45);
  const [weightYoy, setWeightYoy] = useState(30);
  const [weightTransit, setWeightTransit] = useState(25);

  // Recalculate transparent scores interactively when user adjusts weights
  const dynamicScores = useMemo(() => {
    const sum = weightVol + weightYoy + weightTransit;
    const normVol = sum > 0 ? weightVol / sum : 0.45;
    const normYoy = sum > 0 ? weightYoy / sum : 0.3;
    const normTr = sum > 0 ? weightTransit / sum : 0.25;

    return analytics.transparentScores.map((s) => {
      const v = s.componentScores.volume ?? 0;
      const y = s.componentScores.yoy ?? 0;
      const t = s.componentScores.transit ?? 0;
      const score =
        s.missingDimensions.length === 3
          ? null
          : Number((v * normVol + y * normYoy + t * normTr).toFixed(1));
      return { ...s, dynamicComposite: score };
    });
  }, [analytics.transparentScores, weightVol, weightYoy, weightTransit]);

  return (
    <div className="space-y-8">
      {/* 2019 Pre-Pandemic Baseline Comparison */}
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-[#4A1224] dark:text-[#D2B06B]" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                2019 Pre-Pandemic Baseline Indexing
              </h2>
              <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8]">
                Measures structural recovery vs. 2019 (2019 = 100.0) without inventing absent 2019 values
              </p>
            </div>
          </div>
          <DataStatusIndicator
            status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
            year="Baseline 2019"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {analytics.baseline2019.map((b) => (
            <div
              key={b.airportCode}
              className="p-4 rounded-xl bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                  {b.airportCode}
                </span>
                <span className="font-mono text-[11px] text-[#874752] dark:text-[#D4949F]">
                  {b.baselineAvailable
                    ? `2019 = ${b.baselineValueMillions?.toFixed(1)}M`
                    : '2019 ABSENT'}
                </span>
              </div>
              <p className="text-xs text-[#4A2E39] dark:text-[#D8CBB8] leading-relaxed">
                {b.note}
              </p>
              {b.baselineAvailable && b.comparisons.length > 0 && (
                <div className="pt-2 border-t border-[#E4D8CA] dark:border-[#D2B06B]/15 space-y-1 text-[11px] font-mono tabular-nums">
                  {b.comparisons.slice(-3).map((c) => (
                    <div key={c.year} className="flex justify-between">
                      <span className="text-[#6B535D] dark:text-[#C9B7A2]">{c.year}</span>
                      <span className="text-[#230E18] dark:text-[#FAF6F0]">
                        {c.recoveryIndex2019Eq100 !== null
                          ? `Index ${c.recoveryIndex2019Eq100} (${
                              (c.deltaVs2019Pct ?? 0) >= 0 ? '+' : ''
                            }${c.deltaVs2019Pct}%)`
                          : 'MISSING'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Exploratory Forecasting Gate */}
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <LineChart className="w-5 h-5 text-[#4A1224] dark:text-[#D2B06B]" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                Exploratory Forecasting Gate (Statistically Defensible Only)
              </h2>
              <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8]">
                Requires non-demo verified data, n ≥ 4 annual observations, and OLS fit R² ≥ 0.70
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-[#874752] dark:text-[#D4949F]">
            Non-Fabrication Guardrail Active
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Hub</th>
                <th className="py-2.5 px-3">Gate Status</th>
                <th className="py-2.5 px-3 text-right">Verified n</th>
                <th className="py-2.5 px-3 text-right">OLS R²</th>
                <th className="py-2.5 px-3 text-right">Indicative Forecast</th>
                <th className="py-2.5 pl-3">Statistical Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
              {analytics.exploratoryForecasts.map((fc) => (
                <tr key={fc.airportCode}>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                    {fc.airportCode}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <span
                      className={
                        fc.defensible
                          ? 'text-[#28593E] dark:text-[#7FD1A3]'
                          : 'text-[#874752] dark:text-[#D4949F]'
                      }
                    >
                      {fc.defensible ? 'DEFENSIBLE' : 'SUPPRESSED'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {fc.sampleSize}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {fc.rSquared !== null ? fc.rSquared.toFixed(3) : 'N/A'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                    {fc.nextYearForecastMillions !== null
                      ? `${fc.nextYearForecastMillions}M (±${fc.indicativeBandPlusMinusMillions}M)`
                      : 'Suppressed'}
                  </td>
                  <td className="py-3 pl-3 text-[#5C444E] dark:text-[#D8CBB8]">
                    {fc.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Transparent Interactive Airport Scoring Model */}
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#4A1224] dark:text-[#D2B06B]" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                Transparent Multi-Criteria Hub Scoring ({analytics.referenceYear})
              </h2>
              <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8]">
                Adjust criteria weights to test structural sensitivity; demo inputs never produce empirical rankings
              </p>
            </div>
          </div>
          {dataset.datasetMeta.isDemoMode && (
            <span className="font-mono text-[11px] text-[#874752] dark:text-[#D4949F]">
              STRUCTURAL DEMO MODEL ONLY
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-xl bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20 text-xs">
          <label className="space-y-1.5">
            <div className="flex justify-between font-mono">
              <span>Absolute Volume Weight</span>
              <span className="text-[#4A1224] dark:text-[#D2B06B]">{weightVol}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={weightVol}
              onChange={(e) => setWeightVol(Number(e.target.value))}
              className="w-full accent-[#4A1224] dark:accent-[#D2B06B]"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between font-mono">
              <span>YoY Momentum Weight</span>
              <span className="text-[#4A1224] dark:text-[#D2B06B]">{weightYoy}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={weightYoy}
              onChange={(e) => setWeightYoy(Number(e.target.value))}
              className="w-full accent-[#4A1224] dark:accent-[#D2B06B]"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between font-mono">
              <span>Transit Dwell Share Weight</span>
              <span className="text-[#4A1224] dark:text-[#D2B06B]">{weightTransit}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={weightTransit}
              onChange={(e) => setWeightTransit(Number(e.target.value))}
              className="w-full accent-[#4A1224] dark:accent-[#D2B06B]"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Hub</th>
                <th className="py-2.5 px-3 text-right">Volume Norm</th>
                <th className="py-2.5 px-3 text-right">YoY Norm</th>
                <th className="py-2.5 px-3 text-right">Transit Norm</th>
                <th className="py-2.5 px-3 text-right">Weighted Index</th>
                <th className="py-2.5 pl-3">Transparency Caveat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
              {dynamicScores.map((s) => (
                <tr key={s.airportCode}>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                    {s.airportCode}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {s.componentScores.volume ?? 'N/A'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {s.componentScores.yoy ?? 'N/A'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {s.componentScores.transit ?? 'N/A'}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                    {s.dynamicComposite !== null ? s.dynamicComposite.toFixed(1) : 'N/A'}
                  </td>
                  <td className="py-3 pl-3 text-[#5C444E] dark:text-[#D8CBB8]">
                    {s.caveat}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Anomaly & Distortion Diagnostics */}
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <AlertTriangle className="w-5 h-5 text-[#874752] dark:text-[#D4949F]" />
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              Anomaly &amp; Structural Distortion Ledger
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8]">
              Automated detection of null records and base-effect post-2021 percentage spikes
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Hub</th>
                <th className="py-2.5 px-3">Year</th>
                <th className="py-2.5 px-3">Classification</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 pl-3">Diagnostic Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
              {analytics.anomalies.map((a, idx) => (
                <tr key={`${a.airportCode}-${a.year}-${idx}`}>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                    {a.airportCode}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums">{a.year}</td>
                  <td className="py-2.5 px-3 text-[#230E18] dark:text-[#FAF6F0]">
                    {a.anomalyType}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#874752] dark:text-[#D4949F]">
                    {a.severity}
                  </td>
                  <td className="py-2.5 pl-3 text-[#5C444E] dark:text-[#D8CBB8]">
                    {a.explanation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
