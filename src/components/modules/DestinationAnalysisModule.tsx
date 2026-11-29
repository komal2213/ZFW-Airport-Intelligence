import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  AggregatedMetrics,
  DestinationMarketRecord,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { DataStatusIndicator, ProvenanceLine } from '../ui/DataStatusIndicator';
import { DestinationQuadrantChart } from '../charts/InteractiveCharts';

interface DestinationAnalysisModuleProps {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  selectedCountry: DestinationMarketRecord | null;
  onSelectCountry: (country: DestinationMarketRecord | null) => void;
}

export function DestinationAnalysisModule({
  dataset,
  analytics,
  selectedCountry,
  onSelectCountry,
}: DestinationAnalysisModuleProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'volume' | 'growth'>('volume');

  const availableYears = [...new Set(dataset.destinationMarkets.map((m) => m.year))].sort(
    (a, b) => b - a
  );
  const [yearFilter, setYearFilter] = useState<number>(
    availableYears.includes(analytics.referenceYear)
      ? analytics.referenceYear
      : availableYears[0] ?? 2024
  );

  const filteredMarkets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.destinationMarkets
      .filter((m) => m.year === yearFilter)
      .filter((m) =>
        analytics.activeFilters.tier === 'ALL'
          ? true
          : m.tier === analytics.activeFilters.tier
      )
      .filter((m) =>
        analytics.activeFilters.status === 'ALL'
          ? true
          : m.dataStatus === analytics.activeFilters.status
      )
      .filter((m) =>
        q
          ? m.countryName.toLowerCase().includes(q) ||
            m.countryCode.toLowerCase().includes(q) ||
            m.region.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        if (sortBy === 'growth') {
          return (b.yoyGrowthPct ?? -999) - (a.yoyGrowthPct ?? -999);
        }
        return (b.totalPaxThousands ?? -1) - (a.totalPaxThousands ?? -1);
      });
  }, [
    dataset.destinationMarkets,
    yearFilter,
    analytics.activeFilters.tier,
    analytics.activeFilters.status,
    searchQuery,
    sortBy,
  ]);

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                Destination Corridor Positioning ({yearFilter})
              </h2>
              <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
                Scale (Volume) versus momentum (YoY %) across tracked markets
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F2EAE0] dark:bg-[#190810] rounded-lg">
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYearFilter(yr)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    yearFilter === yr
                      ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                      : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          </div>

          <DestinationQuadrantChart
            markets={filteredMarkets}
            selectedCountryCode={selectedCountry?.countryCode ?? null}
            onSelectCountry={(m) => onSelectCountry(m)}
          />

          <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
            <ProvenanceLine
              status={dataset.datasetMeta.isDemoMode ? 'demo' : 'verified'}
              year={yearFilter}
              source="Markets with missing YoY or volume are excluded from scatter plot"
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
          {selectedCountry ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E4D8CA] dark:border-[#D2B06B]/20">
                <div>
                  <p className="font-mono text-xs text-[#967231] dark:text-[#D2B06B]">
                    Country Drill-Down · {selectedCountry.countryCode} ·{' '}
                    {selectedCountry.tier}
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] mt-0.5">
                    {selectedCountry.countryName}
                  </h3>
                  <p className="text-xs text-[#6B535D] dark:text-[#C9B7A2]">
                    {selectedCountry.region}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCountry(null)}
                  className="p-1.5 rounded-lg text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0] hover:bg-[#F2EAE0] dark:hover:bg-[#331422] cursor-pointer"
                  aria-label="Close country dossier"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                    Total Volume ({selectedCountry.year})
                  </p>
                  <p className="font-mono text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                    {selectedCountry.totalPaxThousands !== null
                      ? `${selectedCountry.totalPaxThousands.toLocaleString()}k`
                      : 'MISSING'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                    YoY Growth
                  </p>
                  <p className="font-mono text-2xl font-semibold text-[#4A1224] dark:text-[#D2B06B] tabular-nums">
                    {selectedCountry.yoyGrowthPct !== null
                      ? `${selectedCountry.yoyGrowthPct > 0 ? '+' : ''}${selectedCountry.yoyGrowthPct.toFixed(1)}%`
                      : 'N/A'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
                <p className="text-xs font-semibold text-[#230E18] dark:text-[#FAF6F0] mb-2.5">
                  UAE Hub Split (Thousands)
                </p>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20">
                    <p className="font-mono text-[#4A1224] dark:text-[#D2B06B] font-semibold">
                      DXB
                    </p>
                    <p className="mt-1 font-mono text-sm tabular-nums text-[#230E18] dark:text-[#FAF6F0]">
                      {selectedCountry.dxbPaxThousands !== null
                        ? `${selectedCountry.dxbPaxThousands.toLocaleString()}k`
                        : 'N/A'}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20">
                    <p className="font-mono text-[#967231] dark:text-[#D4949F] font-semibold">
                      AUH
                    </p>
                    <p className="mt-1 font-mono text-sm tabular-nums text-[#230E18] dark:text-[#FAF6F0]">
                      {selectedCountry.auhPaxThousands !== null
                        ? `${selectedCountry.auhPaxThousands.toLocaleString()}k`
                        : 'N/A'}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20">
                    <p className="font-mono text-[#874752] dark:text-[#C9B7A2] font-semibold">
                      SHJ
                    </p>
                    <p className="mt-1 font-mono text-sm tabular-nums text-[#230E18] dark:text-[#FAF6F0]">
                      {selectedCountry.shjPaxThousands !== null
                        ? `${selectedCountry.shjPaxThousands.toLocaleString()}k`
                        : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15 space-y-2">
                <p className="text-xs font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                  ZFW Commercial &amp; Methodological Context
                </p>
                <p className="text-xs leading-relaxed text-[#4A2E39] dark:text-[#D8CBB8]">
                  {selectedCountry.notes}
                </p>
              </div>

              <div className="pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
                <ProvenanceLine
                  status={selectedCountry.dataStatus}
                  year={selectedCountry.year}
                  source={selectedCountry.source}
                />
              </div>
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <p className="font-editorial text-xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                Select a Destination Corridor
              </p>
              <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] max-w-xs mx-auto leading-relaxed">
                Click any node in the positioning chart or any row in the destination ledger below to inspect hub-level corridor splits and ZFW relevance.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              Destination Country Corridor Ledger ({yearFilter})
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
              Click a row to open its hub-by-hub breakdown
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B535D] dark:text-[#C9B7A2] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country or region..."
                aria-label="Search destination markets"
                className="pl-8 pr-3 py-1.5 text-xs bg-[#FAF6F0] dark:bg-[#190810] border border-[#D8CBB8] dark:border-[#D2B06B]/30 rounded-lg text-[#230E18] dark:text-[#FAF6F0] placeholder-[#8C7780] focus:outline-none focus:border-[#4A1224] dark:focus:border-[#D2B06B]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F2EAE0] dark:bg-[#190810] rounded-lg">
              <button
                type="button"
                onClick={() => setSortBy('volume')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === 'volume'
                    ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                    : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
                }`}
              >
                Sort: Volume
              </button>
              <button
                type="button"
                onClick={() => setSortBy('growth')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  sortBy === 'growth'
                    ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                    : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
                }`}
              >
                Sort: YoY %
              </button>
            </div>
          </div>
        </div>

        {filteredMarkets.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6B535D] dark:text-[#D8CBB8]">
            No destination corridors match the active filter combination.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                  <th className="py-2.5 pr-4">Country</th>
                  <th className="py-2.5 px-3">Tier / Region</th>
                  <th className="py-2.5 px-3 text-right">Total (k)</th>
                  <th className="py-2.5 px-3 text-right">YoY %</th>
                  <th className="py-2.5 px-3 text-right">DXB (k)</th>
                  <th className="py-2.5 px-3 text-right">AUH (k)</th>
                  <th className="py-2.5 px-3 text-right">SHJ (k)</th>
                  <th className="py-2.5 pl-3">Provenance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
                {filteredMarkets.map((m) => (
                  <tr
                    key={`${m.countryCode}-${m.year}`}
                    onClick={() => onSelectCountry(m)}
                    className={`cursor-pointer transition-colors ${
                      selectedCountry?.countryCode === m.countryCode &&
                      selectedCountry?.year === m.year
                        ? 'bg-[#FAF6F0] dark:bg-[#331422]/65'
                        : 'hover:bg-[#FAF6F0] dark:hover:bg-[#331422]/40'
                    }`}
                  >
                    <td className="py-3 pr-4 font-medium text-[#230E18] dark:text-[#FAF6F0]">
                      <span className="font-mono text-[#4A1224] dark:text-[#D2B06B] mr-2">
                        {m.countryCode}
                      </span>
                      {m.countryName}
                    </td>
                    <td className="py-3 px-3 text-[#5C444E] dark:text-[#D8CBB8]">
                      {m.tier} · {m.region}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                      {m.totalPaxThousands !== null
                        ? m.totalPaxThousands.toLocaleString()
                        : 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {m.yoyGrowthPct !== null
                        ? `${m.yoyGrowthPct > 0 ? '+' : ''}${m.yoyGrowthPct.toFixed(1)}%`
                        : 'N/A'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C444E] dark:text-[#C9B7A2]">
                      {m.dxbPaxThousands !== null
                        ? m.dxbPaxThousands.toLocaleString()
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C444E] dark:text-[#C9B7A2]">
                      {m.auhPaxThousands !== null
                        ? m.auhPaxThousands.toLocaleString()
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C444E] dark:text-[#C9B7A2]">
                      {m.shjPaxThousands !== null
                        ? m.shjPaxThousands.toLocaleString()
                        : '—'}
                    </td>
                    <td className="py-3 pl-3">
                      <DataStatusIndicator status={m.dataStatus} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
