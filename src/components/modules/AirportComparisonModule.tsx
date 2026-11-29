import { useState } from 'react';
import type {
  AggregatedMetrics,
  AirportCode,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { DataStatusIndicator, ProvenanceLine } from '../ui/DataStatusIndicator';

interface AirportComparisonModuleProps {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  focusedAirport: AirportCode;
  onSelectAirport: (code: AirportCode) => void;
}

type ComparisonMetric = 'volume' | 'yoy' | 'transit';

export function AirportComparisonModule({
  dataset,
  analytics,
  focusedAirport,
  onSelectAirport,
}: AirportComparisonModuleProps) {
  const [metricView, setMetricView] = useState<ComparisonMetric>('volume');

  const years = [...new Set(dataset.airportAnnualSeries.map((r) => r.year))].sort(
    (a, b) => a - b
  );
  const selectedProfile = dataset.airportProfiles.find(
    (p) => p.code === focusedAirport
  );
  const selectedSeries = dataset.airportAnnualSeries
    .filter((r) => r.airportCode === focusedAirport)
    .sort((a, b) => a.year - b.year);

  const focusedSummary = analytics.hubSummaries.find(
    (h) => h.airportCode === focusedAirport
  );

  return (
    <div className="space-y-8">
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              UAE Hub Comparative Architecture: DXB · AUH · SHJ
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
              Structural comparison across terminal infrastructure, carrier profile, and passenger throughput
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2EAE0] dark:bg-[#190810] rounded-lg">
            {(
              [
                { id: 'volume', label: 'Volume (M)' },
                { id: 'yoy', label: 'YoY Growth (%)' },
                { id: 'transit', label: 'Transit Share (%)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMetricView(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  metricView === tab.id
                    ? 'bg-[#FFFDF9] dark:bg-[#D2B06B] text-[#230E18] dark:text-[#16080F] shadow-sm'
                    : 'text-[#6B535D] dark:text-[#D8CBB8] hover:text-[#230E18] dark:hover:text-[#FAF6F0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {dataset.airportProfiles.map((profile) => {
            const summary = analytics.hubSummaries.find(
              (h) => h.airportCode === profile.code
            );
            const isSelected = focusedAirport === profile.code;

            return (
              <button
                key={profile.code}
                type="button"
                onClick={() => onSelectAirport(profile.code)}
                className={`text-left rounded-xl p-5 border transition-colors cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#FAF6F0] dark:bg-[#361423]/90 border-[#4A1224] dark:border-[#D2B06B] ring-1 ring-[#4A1224] dark:ring-[#D2B06B]'
                    : 'bg-[#FFFDF9] dark:bg-[#1A0810]/70 border-[#E4D8CA] dark:border-[#D2B06B]/20 hover:border-[#B88F45] dark:hover:border-[#D2B06B]/55'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-lg font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                      {profile.code}
                    </span>
                    <span className="text-[11px] font-mono text-[#6B535D] dark:text-[#D4949F]">
                      {profile.emirate}
                    </span>
                  </div>
                  <h3 className="mt-1 font-editorial text-xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                    {profile.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#6B535D] dark:text-[#C9B7A2]">
                    {profile.operator}
                  </p>

                  <div className="mt-4 pt-4 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15 grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                        {analytics.referenceYear} Volume
                      </p>
                      <p className="font-mono text-lg font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                        {summary?.latestPassengersMillions !== null &&
                        summary?.latestPassengersMillions !== undefined
                          ? `${summary.latestPassengersMillions.toFixed(1)}M`
                          : 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                        Transit Share
                      </p>
                      <p className="font-mono text-lg font-semibold text-[#230E18] dark:text-[#FAF6F0] tabular-nums">
                        {summary?.transitSharePct !== null &&
                        summary?.transitSharePct !== undefined
                          ? `${summary.transitSharePct.toFixed(1)}%`
                          : 'N/A'}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 text-xs text-[#4A2E39] dark:text-[#D8CBB8] leading-relaxed">
                    {profile.luxuryConcourseReadiness}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15 flex items-center justify-between">
                  <DataStatusIndicator
                    status={summary?.latestDataStatus ?? profile.dataStatus}
                    year={analytics.referenceYear}
                  />
                  <span className="text-xs font-medium text-[#4A1224] dark:text-[#D2B06B]">
                    {isSelected ? 'Active Dossier' : 'Inspect →'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-6 border-t border-[#E4D8CA] dark:border-[#D2B06B]/20 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[11px] font-medium text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Airport</th>
                {years.map((yr) => (
                  <th key={yr} className="py-2.5 px-3 text-right font-mono">
                    {yr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10 text-sm">
              {(['DXB', 'AUH', 'SHJ', 'RKT'] as AirportCode[]).map((code) => (
                <tr
                  key={code}
                  onClick={() => onSelectAirport(code)}
                  className={`cursor-pointer transition-colors ${
                    focusedAirport === code
                      ? 'bg-[#FAF6F0] dark:bg-[#331422]/65'
                      : 'hover:bg-[#FAF6F0] dark:hover:bg-[#331422]/40'
                  }`}
                >
                  <td className="py-3 pr-4 font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                    {code}
                  </td>
                  {years.map((yr) => {
                    const rec = dataset.airportAnnualSeries.find(
                      (r) => r.airportCode === code && r.year === yr
                    );
                    let display = 'N/A';
                    if (rec) {
                      if (metricView === 'volume' && rec.totalPassengersMillions !== null) {
                        display = `${rec.totalPassengersMillions.toFixed(1)}M`;
                      } else if (metricView === 'yoy' && rec.yoyGrowthPct !== null) {
                        display = `${rec.yoyGrowthPct > 0 ? '+' : ''}${rec.yoyGrowthPct.toFixed(1)}%`;
                      } else if (
                        metricView === 'transit' &&
                        rec.transitSharePct !== null
                      ) {
                        display = `${rec.transitSharePct.toFixed(1)}%`;
                      }
                    }

                    const statusLabel =
                      rec?.dataStatus === 'estimated'
                        ? ' (est)'
                        : rec?.dataStatus === 'missing'
                          ? ' ·'
                          : '';

                    return (
                      <td
                        key={yr}
                        className={`py-3 px-3 text-right font-mono tabular-nums ${
                          display === 'N/A'
                            ? 'text-[#874752] dark:text-[#D4949F]'
                            : rec?.dataStatus === 'estimated'
                              ? 'text-[#8C6520] dark:text-[#D2B06B]'
                              : 'text-[#230E18] dark:text-[#FAF6F0]'
                        }`}
                        title={rec?.confidenceNote}
                      >
                        {display}
                        {statusLabel}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {selectedProfile && (
        <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#E4D8CA] dark:border-[#D2B06B]/20">
            <div>
              <p className="font-mono text-xs text-[#967231] dark:text-[#D2B06B]">
                Hub Drill-Down Dossier · {selectedProfile.code}
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] mt-0.5">
                {selectedProfile.name}
              </h2>
            </div>
            <ProvenanceLine
              status={focusedSummary?.latestDataStatus ?? selectedProfile.dataStatus}
              year={analytics.referenceYear}
              source={selectedProfile.source}
            />
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#4A2E39] dark:text-[#D8CBB8] leading-relaxed">
            <div>
              <h3 className="font-sans text-xs font-semibold text-[#230E18] dark:text-[#D2B06B] mb-1.5">
                Terminal &amp; Concourse Footprint
              </h3>
              <p>{selectedProfile.terminalProfile}</p>
            </div>
            <div>
              <h3 className="font-sans text-xs font-semibold text-[#230E18] dark:text-[#D2B06B] mb-1.5">
                Carrier &amp; Traffic Composition
              </h3>
              <p>{selectedProfile.primaryCarrierStructure}</p>
            </div>
            <div>
              <h3 className="font-sans text-xs font-semibold text-[#230E18] dark:text-[#D2B06B] mb-1.5">
                ZFW Luxury Retail Implications
              </h3>
              <p>{selectedProfile.retailFootprintNotes}</p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
            <h3 className="font-sans text-xs font-semibold text-[#230E18] dark:text-[#FAF6F0] mb-3">
              Annual Audit Trail ({selectedProfile.code})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                    <th className="py-2 pr-4">Year</th>
                    <th className="py-2 px-3 text-right">Passengers (M)</th>
                    <th className="py-2 px-3 text-right">Intl %</th>
                    <th className="py-2 px-3 text-right">Transit %</th>
                    <th className="py-2 px-3 text-right">YoY %</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3">Confidence &amp; Source Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
                  {selectedSeries.map((row) => (
                    <tr key={row.year}>
                      <td className="py-2.5 pr-4 font-mono font-semibold tabular-nums">
                        {row.year}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {row.totalPassengersMillions !== null
                          ? row.totalPassengersMillions.toFixed(1)
                          : 'MISSING'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {row.internationalSharePct !== null
                          ? `${row.internationalSharePct.toFixed(1)}%`
                          : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {row.transitSharePct !== null
                          ? `${row.transitSharePct.toFixed(1)}%`
                          : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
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
          </div>
        </section>
      )}
    </div>
  );
}
