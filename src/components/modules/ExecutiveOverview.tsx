import { useState } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import type {
  AggregatedMetrics,
  AirportCode,
  ModuleId,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { DataStatusIndicator, ProvenanceLine } from '../ui/DataStatusIndicator';
import { HubVolumeBarChart } from '../charts/InteractiveCharts';

interface ExecutiveOverviewProps {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  onNavigate: (moduleId: ModuleId) => void;
  onInspectAirport: (code: AirportCode) => void;
}

export function ExecutiveOverview({
  dataset,
  analytics,
  onNavigate,
  onInspectAirport,
}: ExecutiveOverviewProps) {
  const [imgError, setImgError] = useState(false);

  const gccTier = analytics.marketTierBreakdown.find((t) => t.tier === 'GCC');
  const intlTier = analytics.marketTierBreakdown.find(
    (t) => t.tier === 'International'
  );

  return (
    <div className="space-y-8">
      {/* 4-Column Executive KPI Strip */}
      <section aria-label="Executive key performance indicators">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B535D] dark:text-[#D8CBB8]">
                UAE Hub Throughput ({analytics.referenceYear})
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                {analytics.totalUaePassengersMillions !== null
                  ? `${analytics.totalUaePassengersMillions.toFixed(1)}M`
                  : 'N/A'}
              </p>
              <p className="mt-1 text-xs text-[#5C444E] dark:text-[#C9B7A2]">
                {analytics.activeFilters.airport === 'ALL'
                  ? 'Aggregate across non-null hubs (DXB, AUH, SHJ)'
                  : `Filtered to ${analytics.activeFilters.airport} corridor`}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
              <DataStatusIndicator
                status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
                year={analytics.referenceYear}
                source={dataset.datasetMeta.title}
              />
            </div>
          </div>

          <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B535D] dark:text-[#D8CBB8]">
                Leading Hub Share
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#4A1224] dark:text-[#D2B06B] tabular-nums">
                {analytics.leadingHub
                  ? `${analytics.leadingHub.airportCode} · ${
                      analytics.leadingHub.shareOfUaeTotalPct?.toFixed(1) ?? '—'
                    }%`
                  : 'N/A'}
              </p>
              <p className="mt-1 text-xs text-[#5C444E] dark:text-[#C9B7A2] tabular-nums">
                {analytics.hubConcentrationHHI !== null
                  ? `HHI Concentration Index: ${analytics.hubConcentrationHHI.toLocaleString()}`
                  : 'Single-hub filter active'}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
              <DataStatusIndicator
                status={analytics.leadingHub?.latestDataStatus ?? 'missing'}
                year={analytics.referenceYear}
                source={analytics.leadingHub?.source}
              />
            </div>
          </div>

          <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B535D] dark:text-[#D8CBB8]">
                Weighted YoY Trajectory
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                {analytics.uaeYoYWeightedPct !== null
                  ? `${analytics.uaeYoYWeightedPct > 0 ? '+' : ''}${analytics.uaeYoYWeightedPct.toFixed(1)}%`
                  : 'N/A'}
              </p>
              <p className="mt-1 text-xs text-[#5C444E] dark:text-[#C9B7A2]">
                Computed strictly from consecutive non-null years
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
              <DataStatusIndicator
                status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
                year={analytics.referenceYear}
                source="Derived server-side from annual series"
              />
            </div>
          </div>

          <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#6B535D] dark:text-[#D8CBB8]">
                Dataset Completeness &amp; Verification
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold text-[#967231] dark:text-[#D2B06B] tabular-nums">
                {analytics.dataQuality.completenessRatioPct.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-[#5C444E] dark:text-[#C9B7A2] tabular-nums">
                {analytics.dataQuality.verifiedCount} verified ·{' '}
                {analytics.dataQuality.estimatedCount} est ·{' '}
                {analytics.dataQuality.missingCount} missing
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
              <button
                type="button"
                onClick={() => onNavigate('quality')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A1224] dark:text-[#D2B06B] hover:text-[#967231] dark:hover:text-[#FAF6F0] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Inspect Audit Matrix</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Focal Anchor */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] text-balance">
                  UAE Hub Passenger Architecture
                </h2>
                <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
                  Multi-year volume trajectory across DXB, AUH, and SHJ (Millions)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('airports')}
                className="text-xs font-medium text-[#4A1224] dark:text-[#D2B06B] hover:text-[#967231] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Compare Hubs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <HubVolumeBarChart
              series={dataset.airportAnnualSeries}
              selectedAirport={analytics.activeFilters.airport}
              onSelectAirport={onInspectAirport}
            />
          </div>

          <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
            <ProvenanceLine
              status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
              year="2021–2025"
              source={dataset.datasetMeta.title}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#230E18] dark:bg-[#19070F]/90 text-[#FAF6F0] rounded-xl overflow-hidden border border-[#3B1928] dark:border-[#D2B06B]/30 flex flex-col justify-between">
          <div className="relative h-48 lg:h-52 w-full bg-[#16080F] overflow-hidden">
            {!imgError ? (
              <img
                src="/src/assets/images/zfw_atelier_showcase_1795719828036.jpg"
                alt="Zafeer Fine Jewellery & Watches luxury airport concourse boutique concept"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#230E18] to-[#4A1224] text-[#D2B06B] p-6 text-center">
                <Building2 className="w-8 h-8 mb-2 opacity-80" />
                <p className="font-editorial text-lg">ZFW Concourse Atelier Concept</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#230E18] via-[#230E18]/35 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5">
              <p className="font-mono text-[11px] text-[#D2B06B] tracking-wide">
                Zafeer Fine Jewellery &amp; Watches · Strategic Brief
              </p>
            </div>
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#FAF6F0] text-balance">
                GCC &amp; International Corridor Balance
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#D8CBB8]">
                Airport expansion for ZFW depends on balancing high-repeat GCC gifting traffic against long-haul international transfer dwell windows rather than chasing headline passenger volume alone.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#3B1928] dark:border-[#D2B06B]/20">
              <div>
                <p className="text-[11px] text-[#D2B06B]">
                  GCC Corridors ({gccTier?.year ?? analytics.referenceYear})
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#FAF6F0]">
                  {gccTier?.totalPaxThousands !== null && gccTier?.totalPaxThousands !== undefined
                    ? `${(gccTier.totalPaxThousands / 1000).toFixed(2)}M`
                    : 'N/A'}
                </p>
                <p className="text-[11px] text-[#C9B7A2] tabular-nums">
                  {gccTier?.sharePct !== null && gccTier?.sharePct !== undefined
                    ? `${gccTier.sharePct}% of tracked corridors`
                    : 'Unfiltered share'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#D4949F]">
                  International ({intlTier?.year ?? analytics.referenceYear})
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#FAF6F0]">
                  {intlTier?.totalPaxThousands !== null && intlTier?.totalPaxThousands !== undefined
                    ? `${(intlTier.totalPaxThousands / 1000).toFixed(2)}M`
                    : 'N/A'}
                </p>
                <p className="text-[11px] text-[#C9B7A2] tabular-nums">
                  {intlTier?.sharePct !== null && intlTier?.sharePct !== undefined
                    ? `${intlTier.sharePct}% of tracked corridors`
                    : 'Unfiltered share'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => onNavigate('recommendations')}
                className="px-4 py-2 rounded-lg bg-[#D2B06B] text-[#16080F] text-xs font-semibold hover:bg-[#DFC388] transition-colors cursor-pointer whitespace-nowrap"
              >
                Review Expansion Roadmap
              </button>
              <button
                type="button"
                onClick={() => onNavigate('markets')}
                className="text-xs text-[#D8CBB8] hover:text-[#FAF6F0] transition-colors cursor-pointer whitespace-nowrap"
              >
                Corridor Split →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Hub Executive Table */}
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              UAE Hub Readiness Snapshot ({analytics.referenceYear})
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
              Select any airport row to drill down into terminal concourse structure and multi-year history
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#6B535D] dark:text-[#D4949F]">
            Values marked N/A are explicitly missing in source data
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[11px] font-medium text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-3 pr-4">Airport Hub</th>
                <th className="py-3 px-4 text-right">Volume (M)</th>
                <th className="py-3 px-4 text-right">UAE Share</th>
                <th className="py-3 px-4 text-right">YoY Delta</th>
                <th className="py-3 px-4 text-right">Transit Mix</th>
                <th className="py-3 px-4">Provenance Status</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10 text-sm">
              {analytics.hubSummaries.map((hub) => {
                const profile = dataset.airportProfiles.find(
                  (p) => p.code === hub.airportCode
                );
                return (
                  <tr
                    key={hub.airportCode}
                    className="hover:bg-[#FAF6F0] dark:hover:bg-[#331422]/60 transition-colors"
                  >
                    <td className="py-3.5 pr-4">
                      <div className="font-medium text-[#230E18] dark:text-[#FAF6F0]">
                        <span className="font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B] mr-2">
                          {hub.airportCode}
                        </span>
                        {profile?.name ?? hub.airportCode}
                      </div>
                      <div className="text-xs text-[#6B535D] dark:text-[#C9B7A2]">
                        {profile?.emirate} · {profile?.operator}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#230E18] dark:text-[#FAF6F0]">
                      {hub.latestPassengersMillions !== null
                        ? `${hub.latestPassengersMillions.toFixed(1)}M`
                        : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#4A2E39] dark:text-[#D8CBB8]">
                      {hub.shareOfUaeTotalPct !== null
                        ? `${hub.shareOfUaeTotalPct.toFixed(1)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#4A2E39] dark:text-[#D8CBB8]">
                      {hub.latestYoyGrowthPct !== null
                        ? `${hub.latestYoyGrowthPct > 0 ? '+' : ''}${hub.latestYoyGrowthPct.toFixed(1)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#4A2E39] dark:text-[#D8CBB8]">
                      {hub.transitSharePct !== null
                        ? `${hub.transitSharePct.toFixed(1)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4">
                      <DataStatusIndicator
                        status={hub.latestDataStatus}
                        year={hub.latestYear}
                        source={hub.source}
                      />
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectAirport(hub.airportCode)}
                        className="text-xs font-medium text-[#4A1224] dark:text-[#D2B06B] hover:text-[#967231] cursor-pointer whitespace-nowrap"
                      >
                        Drill Down →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
