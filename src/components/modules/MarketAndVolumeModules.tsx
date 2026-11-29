import { useMemo, useState } from 'react';
import type {
  AggregatedMetrics,
  AirportCode,
  DestinationMarketRecord,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { DataStatusIndicator, ProvenanceLine } from '../ui/DataStatusIndicator';
import {
  HubVolumeBarChart,
  YoYGrowthTrajectoryChart,
} from '../charts/InteractiveCharts';

export function MarketAnalysisModule({
  dataset,
  analytics,
  onSelectCountry,
}: {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  onSelectCountry: (country: DestinationMarketRecord) => void;
}) {
  const [tierView, setTierView] = useState<'ALL' | 'GCC' | 'International'>('ALL');
  const marketYear = analytics.marketTierBreakdown[0]?.year ?? analytics.referenceYear;

  const filteredCorridors = useMemo(() => {
    return dataset.destinationMarkets
      .filter((m) => m.year === marketYear)
      .filter((m) => (tierView === 'ALL' ? true : m.tier === tierView))
      .sort((a, b) => (b.totalPaxThousands ?? -1) - (a.totalPaxThousands ?? -1));
  }, [dataset.destinationMarkets, marketYear, tierView]);

  const maxCorridorPax = Math.max(
    1,
    ...filteredCorridors.map((c) => c.totalPaxThousands ?? 0)
  );

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {analytics.marketTierBreakdown.map((tier) => (
          <div
            key={tier.tier}
            className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-baseline justify-between">
                <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                  {tier.tier === 'GCC'
                    ? 'GCC Regional Corridors'
                    : 'International Long- & Medium-Haul'}
                </h2>
                <span className="font-mono text-xs text-[#967231] dark:text-[#D2B06B] tabular-nums">
                  {tier.corridorCount} corridors
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
                <div>
                  <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                    Tracked Volume
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                    {tier.totalPaxThousands !== null
                      ? `${(tier.totalPaxThousands / 1000).toFixed(2)}M`
                      : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                    Corridor Share
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#4A1224] dark:text-[#D2B06B] tabular-nums">
                    {tier.sharePct !== null ? `${tier.sharePct.toFixed(1)}%` : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                    Mean YoY
                  </p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                    {tier.avgYoyGrowthPct !== null
                      ? `+${tier.avgYoyGrowthPct.toFixed(1)}%`
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15 flex items-center justify-between text-xs text-[#5C444E] dark:text-[#D8CBB8]">
              <span>
                {tier.tier === 'GCC'
                  ? 'High repeat-trip cadence, bridal & Eid gifting propensity'
                  : 'High transit dwell windows, VAT-competitive horology demand'}
              </span>
              <span className="font-mono text-[11px] text-[#874752] dark:text-[#D4949F] tabular-nums">
                {tier.missingCount} missing cells
              </span>
            </div>
          </div>
        ))}
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              Corridor Hub Allocation ({marketYear})
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
              Stacked DXB / AUH / SHJ corridor distribution in thousands of passengers
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2EAE0] dark:bg-[#190810] rounded-lg">
            {(['ALL', 'GCC', 'International'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierView(tier)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tierView === tier
                    ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                    : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
                }`}
              >
                {tier === 'ALL' ? 'All Corridors' : tier}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredCorridors.map((c) => {
            const dxb = c.dxbPaxThousands ?? 0;
            const auh = c.auhPaxThousands ?? 0;
            const shj = c.shjPaxThousands ?? 0;
            const total = c.totalPaxThousands ?? 0;

            return (
              <button
                key={`${c.countryCode}-${c.year}`}
                type="button"
                onClick={() => onSelectCountry(c)}
                className="w-full text-left p-3 rounded-lg hover:bg-[#FAF6F0] dark:hover:bg-[#331422]/65 border border-transparent hover:border-[#E4D8CA] dark:hover:border-[#D2B06B]/30 transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#4A1224] dark:text-[#D2B06B] w-9">
                      {c.countryCode}
                    </span>
                    <span className="text-sm font-medium text-[#230E18] dark:text-[#FAF6F0]">
                      {c.countryName}
                    </span>
                    <span className="text-xs text-[#6B535D] dark:text-[#C9B7A2]">
                      · {c.tier}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <DataStatusIndicator status={c.dataStatus} compact />
                    <span className="font-mono text-xs font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums w-24 text-right">
                      {c.totalPaxThousands !== null
                        ? `${c.totalPaxThousands.toLocaleString()}k`
                        : 'N/A'}
                    </span>
                  </div>
                </div>

                <div className="h-2.5 w-full bg-[#EFE7DC] dark:bg-[#16080F] rounded-sm overflow-hidden flex">
                  {total > 0 && (
                    <>
                      <div
                        style={{ width: `${(dxb / maxCorridorPax) * 100}%` }}
                        className="bg-[#4A1224] dark:bg-[#D2B06B] h-full"
                        title={`DXB: ${dxb.toLocaleString()}k`}
                      />
                      <div
                        style={{ width: `${(auh / maxCorridorPax) * 100}%` }}
                        className="bg-[#B88F45] dark:bg-[#8D2847] h-full"
                        title={`AUH: ${auh.toLocaleString()}k`}
                      />
                      <div
                        style={{ width: `${(shj / maxCorridorPax) * 100}%` }}
                        className="bg-[#874752] dark:bg-[#D4949F] h-full"
                        title={`SHJ: ${shj.toLocaleString()}k`}
                      />
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 pt-4 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-5 text-xs text-[#4A2E39] dark:text-[#FAF6F0]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#4A1224] dark:bg-[#D2B06B] inline-block" /> DXB
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#B88F45] dark:bg-[#8D2847] inline-block" /> AUH
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#874752] dark:bg-[#D4949F] inline-block" /> SHJ
            </span>
          </div>
          <ProvenanceLine
            status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
            year={marketYear}
            source={dataset.datasetMeta.title}
          />
        </div>
      </section>
    </div>
  );
}

export function YoYGrowthModule({
  dataset,
  analytics,
}: {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
}) {
  const [excludeRecoverySpike, setExcludeRecoverySpike] = useState(true);

  return (
    <div className="space-y-8">
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              Year-on-Year Growth Trajectory (%)
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
              Missing observations create explicit line breaks; estimated years render dashed
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2EAE0] dark:bg-[#190810] rounded-lg">
            <button
              type="button"
              onClick={() => setExcludeRecoverySpike(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                excludeRecoverySpike
                  ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                  : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
              }`}
            >
              Normalized (2023–2025)
            </button>
            <button
              type="button"
              onClick={() => setExcludeRecoverySpike(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !excludeRecoverySpike
                  ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                  : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
              }`}
            >
              Full Recovery (2022–2025)
            </button>
          </div>
        </div>

        <YoYGrowthTrajectoryChart
          series={dataset.airportAnnualSeries}
          selectedAirport={analytics.activeFilters.airport}
          excludeRecoverySpike={excludeRecoverySpike}
        />

        <div className="mt-5 pt-4 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15 text-xs text-[#5C444E] dark:text-[#D8CBB8] flex flex-wrap items-center justify-between gap-2">
          <span>
            Methodological Note: 2022 YoY rates (+84% to +200% in demo placeholders) reflect post-2021 low-base normalization rather than steady-state demand.
          </span>
          <DataStatusIndicator
            status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
            year="2022–2025"
          />
        </div>
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <h3 className="font-editorial text-xl font-semibold text-[#230E18] dark:text-[#FAF6F0] mb-4">
          Annual YoY Growth Ledger &amp; Confidence Annotations
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Hub</th>
                <th className="py-2.5 px-3">Year</th>
                <th className="py-2.5 px-3 text-right">Volume (M)</th>
                <th className="py-2.5 px-3 text-right">YoY %</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3">Analytical Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
              {dataset.airportAnnualSeries
                .filter((r) =>
                  analytics.activeFilters.airport === 'ALL'
                    ? true
                    : r.airportCode === analytics.activeFilters.airport
                )
                .map((row) => (
                  <tr key={`${row.airportCode}-${row.year}`}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                      {row.airportCode}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{row.year}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.totalPassengersMillions !== null
                        ? row.totalPassengersMillions.toFixed(1)
                        : 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                      {row.yoyGrowthPct !== null
                        ? `${row.yoyGrowthPct > 0 ? '+' : ''}${row.yoyGrowthPct.toFixed(1)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-2.5 px-3">
                      <DataStatusIndicator status={row.dataStatus} compact />
                    </td>
                    <td className="py-2.5 pl-3 text-[#5C444E] dark:text-[#D8CBB8]">
                      {row.confidenceNote}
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

export function AbsoluteVolumeModule({
  dataset,
  analytics,
  onInspectAirport,
}: {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  onInspectAirport: (code: AirportCode) => void;
}) {
  const [selectedYear, setSelectedYear] = useState<number>(analytics.referenceYear);

  const years = [...new Set(dataset.airportAnnualSeries.map((r) => r.year))].sort(
    (a, b) => a - b
  );

  const yearRecords = dataset.airportAnnualSeries.filter(
    (r) => r.year === selectedYear
  );
  const yearTotal = yearRecords.reduce<number>(
    (sum, r) => sum + (r.totalPassengersMillions ?? 0),
    0
  );

  return (
    <div className="space-y-8">
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              Absolute Passenger Scale vs. Percentage Distortion
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
              Evaluating real addressable footfall magnitude across UAE hubs
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2EAE0] dark:bg-[#190810] rounded-lg">
            {years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedYear === yr
                    ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                    : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-6">
          {(['DXB', 'AUH', 'SHJ', 'RKT'] as AirportCode[]).map((code) => {
            const rec = yearRecords.find((r) => r.airportCode === code);
            const val = rec?.totalPassengersMillions ?? null;
            const pct =
              val !== null && yearTotal > 0 ? (val / yearTotal) * 100 : null;

            return (
              <div
                key={code}
                className="p-5 rounded-xl bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-base font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                      {code}
                    </span>
                    <DataStatusIndicator
                      status={rec?.dataStatus ?? 'missing'}
                      compact
                    />
                  </div>
                  <p className="mt-2 font-mono text-3xl font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                    {val !== null ? `${val.toFixed(1)}M` : 'MISSING'}
                  </p>
                  <div className="mt-3 h-2 w-full bg-[#E4D8CA] dark:bg-[#331422] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#4A1224] dark:bg-[#D2B06B]"
                      style={{ width: `${pct ?? 0}%` }}
                    />
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#5C444E] dark:text-[#C9B7A2] tabular-nums">
                  {pct !== null
                    ? `${pct.toFixed(1)}% of ${selectedYear} non-null UAE hub sum`
                    : 'Excluded from share denominator (null record)'}
                </p>
              </div>
            );
          })}
        </div>

        <HubVolumeBarChart
          series={dataset.airportAnnualSeries}
          selectedAirport={analytics.activeFilters.airport}
          onSelectAirport={onInspectAirport}
        />
      </section>
    </div>
  );
}
