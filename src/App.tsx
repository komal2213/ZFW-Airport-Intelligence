import { useCallback, useEffect, useState } from 'react';
import type {
  AggregatedMetrics,
  AirportCode,
  AnalyticsFilter,
  DashboardEdition,
  DestinationMarketRecord,
  MissingCriterionMode,
  ScoringWeights,
  ZfwDatasetPayload,
} from './types/intelligence';
import { fetchCurrentDataset } from './services/intelligenceApi';
import {
  ExecutiveShell,
  ZFW_MODULES,
  type ExtendedModuleId,
} from './components/layout/ExecutiveShell';
import { ExecutiveOverview } from './components/modules/ExecutiveOverview';
import { AirportComparisonModule } from './components/modules/AirportComparisonModule';
import {
  AbsoluteVolumeModule,
  MarketAnalysisModule,
  YoYGrowthModule,
} from './components/modules/MarketAndVolumeModules';
import { DestinationAnalysisModule } from './components/modules/DestinationAnalysisModule';
import { DataQualityModule } from './components/modules/DataQualityModule';
import {
  MethodologyModule,
  RecommendationsModule,
} from './components/modules/RecommendationsAndMethodology';
import { AdvancedAnalyticsSuite } from './components/modules/AdvancedAnalyticsSuite';
import {
  V2DecisionWorkspace,
  type V2SectionId,
} from './components/v2/V2DecisionWorkspace';
import {
  V3SignatureWorkspace,
  type V3SectionId,
} from './components/v3/V3SignatureWorkspace';

const DEFAULT_WEIGHTS: ScoringWeights = {
  scale: 30,
  recovery: 20,
  momentum: 15,
  marketDepth: 20,
  reliability: 15,
};

export default function App() {
  const initialEdition: DashboardEdition = (() => {
    if (typeof window === 'undefined') return 'v3';
    const q = new URLSearchParams(window.location.search).get('edition');
    return q === 'v1' || q === 'v2' ? q : 'v3';
  })();

  const [edition, setEdition] = useState<DashboardEdition>(initialEdition);
  const [activeModule, setActiveModule] = useState<ExtendedModuleId>(
    initialEdition === 'v1'
      ? 'overview'
      : initialEdition === 'v2'
        ? 'v2-scoring'
        : 'v3-executive'
  );
  const [focusedAirport, setFocusedAirport] = useState<AirportCode>('DXB');
  const [selectedCountry, setSelectedCountry] =
    useState<DestinationMarketRecord | null>(null);

  // Version 2 & Version 3 Decision Intelligence States
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_WEIGHTS);
  const [strictComparability, setStrictComparability] = useState<boolean>(true);
  const [missingMode, setMissingMode] =
    useState<MissingCriterionMode>('penalize_zero');

  const [filters, setFilters] = useState<AnalyticsFilter>({
    airport: 'ALL',
    year: 'ALL',
    tier: 'ALL',
    status: 'ALL',
  });

  const [dataset, setDataset] = useState<ZfwDatasetPayload | null>(null);
  const [analytics, setAnalytics] = useState<AggregatedMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Keep document root free of forced dark class so V1, V2, and V3 light/luxury palettes render cleanly
  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, [edition]);

  const handleChangeEdition = (nextEdition: DashboardEdition) => {
    setEdition(nextEdition);
    const allowed = ZFW_MODULES.filter((m) => m.editions.includes(nextEdition));
    if (!allowed.some((m) => m.id === activeModule)) {
      setActiveModule(
        allowed[0]?.id ??
          (nextEdition === 'v3'
            ? 'v3-executive'
            : nextEdition === 'v2'
              ? 'v2-scoring'
              : 'overview')
      );
    }
  };

  const loadIntelligence = useCallback(
    async (
      activeFilters: AnalyticsFilter,
      strictComp: boolean,
      mMode: MissingCriterionMode,
      w: ScoringWeights
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchCurrentDataset(activeFilters, {
          strictComparability: strictComp,
          missingMode: mMode,
          weights: w,
        });
        setDataset(res.dataset);
        setAnalytics(res.analytics);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load ZFW Nexus analytical dataset.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadIntelligence(filters, strictComparability, missingMode, weights);
  }, [filters, strictComparability, missingMode, weights, loadIntelligence]);

  const handleInspectAirport = (code: AirportCode) => {
    setFocusedAirport(code);
    setActiveModule(edition === 'v2' ? 'v2-drilldown' : 'airports');
  };

  const handleSelectCountryFromMarket = (country: DestinationMarketRecord) => {
    setSelectedCountry(country);
    setActiveModule('destinations');
  };

  const handleExportBrief = () => {
    if (!dataset || !analytics) return;
    const brief = {
      exportedAt: new Date().toISOString(),
      edition,
      platform: 'ZFW Nexus — Airport Expansion Intelligence',
      datasetMeta: dataset.datasetMeta,
      activeFilters: analytics.activeFilters,
      summaryMetrics: {
        referenceYear: analytics.referenceYear,
        totalUaePassengersMillions: analytics.totalUaePassengersMillions,
        uaeYoYWeightedPct: analytics.uaeYoYWeightedPct,
        hubConcentrationHHI: analytics.hubConcentrationHHI,
        hubSummaries: analytics.hubSummaries,
        marketTierBreakdown: analytics.marketTierBreakdown,
        baseline2019: analytics.baseline2019,
        v2Decision: analytics.v2Decision,
        dataQuality: analytics.dataQuality,
      },
    };
    const blob = new Blob([JSON.stringify(brief, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zfw_nexus_${edition}_brief_${analytics.referenceYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isV2Section = (id: ExtendedModuleId): id is V2SectionId =>
    typeof id === 'string' && id.startsWith('v2-');

  const isV3Section = (id: ExtendedModuleId): id is V3SectionId =>
    typeof id === 'string' && id.startsWith('v3-');

  return (
    <ExecutiveShell
      edition={edition}
      onChangeEdition={handleChangeEdition}
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      dataset={dataset}
      analytics={analytics}
      filters={filters}
      onChangeFilters={setFilters}
      onExportBrief={handleExportBrief}
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-[#4A1224] border border-rose-200 dark:border-[#D4949F]/40 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-900 dark:text-[#FAF6F0]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() =>
              loadIntelligence(filters, strictComparability, missingMode, weights)
            }
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-[#D2B06B] text-white dark:text-[#16080F] font-medium cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      )}

      {loading && !dataset && (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-36 rounded-xl bg-slate-200/70 dark:bg-[#230D17]/80 border border-slate-200 dark:border-[#D2B06B]/20"
              />
            ))}
          </div>
          <div className="h-80 rounded-xl bg-slate-200/70 dark:bg-[#230D17]/80 border border-slate-200 dark:border-[#D2B06B]/20" />
        </div>
      )}

      {dataset && analytics && (
        <div className="transition-opacity duration-150">
          {edition === 'v3' && (
            <V3SignatureWorkspace
              section={isV3Section(activeModule) ? activeModule : 'v3-executive'}
              onSelectSection={(sec) => setActiveModule(sec)}
              dataset={dataset}
              analytics={analytics}
              filters={filters}
              onChangeFilters={setFilters}
              weights={weights}
              onChangeWeights={setWeights}
              strictComparability={strictComparability}
              onToggleStrictComparability={setStrictComparability}
              missingMode={missingMode}
              onChangeMissingMode={setMissingMode}
              focusedAirport={focusedAirport}
              onSelectAirport={setFocusedAirport}
            />
          )}

          {edition === 'v2' && (
            <V2DecisionWorkspace
              section={isV2Section(activeModule) ? activeModule : 'v2-scoring'}
              onSelectSection={(sec) => setActiveModule(sec)}
              dataset={dataset}
              analytics={analytics}
              weights={weights}
              onChangeWeights={setWeights}
              strictComparability={strictComparability}
              onToggleStrictComparability={setStrictComparability}
              missingMode={missingMode}
              onChangeMissingMode={setMissingMode}
              drilldownAirport={focusedAirport}
              onSelectDrilldownAirport={setFocusedAirport}
            />
          )}

          {edition === 'v1' && activeModule === 'overview' && (
            <ExecutiveOverview
              dataset={dataset}
              analytics={analytics}
              onNavigate={(id) => setActiveModule(id)}
              onInspectAirport={handleInspectAirport}
            />
          )}

          {edition === 'v1' && activeModule === 'airports' && (
            <AirportComparisonModule
              dataset={dataset}
              analytics={analytics}
              focusedAirport={focusedAirport}
              onSelectAirport={setFocusedAirport}
            />
          )}

          {edition === 'v1' && activeModule === 'advanced' && (
            <AdvancedAnalyticsSuite dataset={dataset} analytics={analytics} />
          )}

          {edition === 'v1' && activeModule === 'markets' && (
            <MarketAnalysisModule
              dataset={dataset}
              analytics={analytics}
              onSelectCountry={handleSelectCountryFromMarket}
            />
          )}

          {edition === 'v1' && activeModule === 'growth' && (
            <YoYGrowthModule dataset={dataset} analytics={analytics} />
          )}

          {edition === 'v1' && activeModule === 'volume' && (
            <AbsoluteVolumeModule
              dataset={dataset}
              analytics={analytics}
              onInspectAirport={handleInspectAirport}
            />
          )}

          {edition === 'v1' && activeModule === 'destinations' && (
            <DestinationAnalysisModule
              dataset={dataset}
              analytics={analytics}
              selectedCountry={selectedCountry}
              onSelectCountry={setSelectedCountry}
            />
          )}

          {edition === 'v1' && activeModule === 'quality' && (
            <DataQualityModule
              dataset={dataset}
              analytics={analytics}
              onDatasetUpdated={(nextDataset, nextAnalytics) => {
                setDataset(nextDataset);
                setAnalytics(nextAnalytics);
              }}
            />
          )}

          {edition === 'v1' && activeModule === 'recommendations' && (
            <RecommendationsModule dataset={dataset} analytics={analytics} />
          )}

          {edition === 'v1' && activeModule === 'methodology' && (
            <MethodologyModule dataset={dataset} />
          )}
        </div>
      )}
    </ExecutiveShell>
  );
}
