import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  LineChart,
  MessageSquarePlus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  AggregatedMetrics,
  AirportCode,
  AnalyticsFilter,
  MissingCriterionMode,
  ScoringCriterionKey,
  ScoringWeights,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import {
  V3BaselineRecoveryChart,
  V3GccBenchmarkChart,
  V3GrowthTrajectoryChart,
  V3HubComparisonChart,
  V3SensitivityChart,
} from './V3Charts';
import { V3ThreeHubScene } from './V3ThreeHubScene';
import { V3MediaFrame } from './V3MediaFrame';
import airportTerminalImg from '../../assets/images/v3_airport_terminal_1795759854353.jpg';
import luxuryMarketsImg from '../../assets/images/v3_luxury_markets_1795759855049.jpg';
import boutiqueSalonImg from '../../assets/images/v3_boutique_salon_1795759854952.jpg';

export type V3SectionId =
  | 'v3-executive'
  | 'v3-airports'
  | 'v3-markets'
  | 'v3-growth'
  | 'v3-forecast'
  | 'v3-decision'
  | 'v3-evidence';

interface StakeholderFeedbackEntry {
  id: string;
  recordedAt: string;
  reviewerRole: string;
  editionReviewed: 'V1' | 'V2' | 'V3';
  clarityRating: number;
  observation: string;
}

const FEEDBACK_STORAGE_KEY = 'zfw_nexus_real_stakeholder_feedback_v1';

interface V3SignatureWorkspaceProps {
  section: V3SectionId;
  onSelectSection: (s: V3SectionId) => void;
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  filters: AnalyticsFilter;
  onChangeFilters: (next: AnalyticsFilter) => void;
  weights: ScoringWeights;
  onChangeWeights: (next: ScoringWeights) => void;
  strictComparability: boolean;
  onToggleStrictComparability: (val: boolean) => void;
  missingMode: MissingCriterionMode;
  onChangeMissingMode: (mode: MissingCriterionMode) => void;
  focusedAirport: AirportCode;
  onSelectAirport: (code: AirportCode) => void;
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : String(val);
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

const V3_CARD =
  'rounded-xl bg-white/95 backdrop-blur-xs border border-[#E6DFD1] shadow-[0_1px_4px_rgba(19,32,48,0.04)] p-5';

const V3_SUBCARD = 'rounded-lg bg-[#FAF7F1] border border-[#EAE2D3]';

function InfoTooltip({ text }: { text: string }) {
  return (
    <span
      className="relative group inline-flex items-center text-[#68707C] hover:text-[#B18A4A] cursor-help shrink-0"
      title={text}
      tabIndex={0}
      aria-label={text}
    >
      <Info className="w-3.5 h-3.5" />
      <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-150 absolute right-0 top-5 z-30 w-64 rounded-lg bg-[#132030] text-[#F7F3EC] font-sans text-xs font-normal leading-relaxed p-2.5 shadow-lg border border-[#B18A4A]/30">
        {text}
      </span>
    </span>
  );
}

function ExpandableNotes({
  title = 'Methodology & source caveats',
  notes,
}: {
  title?: string;
  notes: string[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl bg-[#FAF7F1] border border-[#E6DFD1] px-4 py-3 text-xs text-[#68707C]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left font-heading text-[13px] font-semibold text-[#1E242E] hover:text-[#B18A4A] cursor-pointer transition-colors"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-[#B18A4A]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[#B18A4A]" />
        )}
      </button>
      {open && (
        <ul className="mt-2.5 pt-2.5 border-t border-[#EAE2D3] space-y-1.5 text-xs leading-relaxed font-normal text-[#68707C] list-disc pl-4">
          {notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function V3SignatureWorkspace({
  section,
  onSelectSection,
  dataset,
  analytics,
  filters,
  onChangeFilters: _onChangeFilters,
  weights,
  onChangeWeights,
  strictComparability,
  onToggleStrictComparability,
  missingMode,
  onChangeMissingMode,
  focusedAirport,
  onSelectAirport,
}: V3SignatureWorkspaceProps) {
  const v2 = analytics.v2Decision;
  const [drillExpanded, setDrillExpanded] = useState(true);
  const [dxbCountryYear, setDxbCountryYear] = useState<number>(2023);
  const [marketTierView, setMarketTierView] = useState<'ALL' | 'GCC' | 'International'>('ALL');
  const [auhShjPeriod, setAuhShjPeriod] = useState<string>('ALL');
  const [growthChartMode, setGrowthChartMode] = useState<'recovery' | 'trajectory'>('recovery');
  const [forecastWindow, setForecastWindow] = useState<'post' | 'full'>('post');
  const [anomalyTab, setAnomalyTab] = useState<'shocks' | 'gaps'>('shocks');
  const [decisionVisualTab, setDecisionVisualTab] = useState<'sensitivity' | '3d'>('sensitivity');
  const [sweepCriterion, setSweepCriterion] = useState<ScoringCriterionKey>('scale');
  const [evidenceTab, setEvidenceTab] = useState<
    'sources' | 'methods' | 'feedback' | 'exports'
  >('sources');

  const [feedbackLog, setFeedbackLog] = useState<StakeholderFeedbackEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StakeholderFeedbackEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [fbRole, setFbRole] = useState('');
  const [fbEdition, setFbEdition] = useState<'V1' | 'V2' | 'V3'>('V3');
  const [fbRating, setFbRating] = useState<number>(5);
  const [fbObservation, setFbObservation] = useState('');

  const persistFeedback = (next: StakeholderFeedbackEntry[]) => {
    setFeedbackLog(next);
    try {
      window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbRole.trim() || !fbObservation.trim()) return;
    const entry: StakeholderFeedbackEntry = {
      id: `fb-${Date.now()}`,
      recordedAt: new Date().toISOString(),
      reviewerRole: fbRole.trim(),
      editionReviewed: fbEdition,
      clarityRating: fbRating,
      observation: fbObservation.trim(),
    };
    persistFeedback([entry, ...feedbackLog]);
    setFbRole('');
    setFbObservation('');
  };

  const latestValidGrowthSelection = useMemo(() => {
    const validCandidates = analytics.hubSummaries.filter(
      (h) => h.latestYoyGrowthPct !== null
    );
    if (validCandidates.length === 0) {
      const requestedHub =
        filters.airport !== 'ALL'
          ? analytics.hubSummaries.find((h) => h.airportCode === filters.airport)
          : null;
      const reason =
        filters.airport === 'RKT'
          ? `RKT ${analytics.referenceYear} YoY unavailable: 2023 baseline (0.52M) is backward-derived.`
          : filters.airport === 'AUH'
            ? `AUH ${analytics.referenceYear} absent or non-comparable (2023 includes Al Ain).`
            : requestedHub?.comparabilityNote ??
              `No valid consecutive non-derived YoY available for ${analytics.referenceYear}.`;
      return { hub: null, explanation: reason };
    }

    const statusRank = (status: string) =>
      status === 'verified' ? 0 : status === 'estimated' ? 1 : 2;
    const sorted = [...validCandidates].sort((a, b) => {
      if (b.latestYear !== a.latestYear) return b.latestYear - a.latestYear;
      const sDiff = statusRank(a.latestDataStatus) - statusRank(b.latestDataStatus);
      if (sDiff !== 0) return sDiff;
      return (b.latestPassengersMillions ?? -1) - (a.latestPassengersMillions ?? -1);
    });

    const selected = sorted[0];
    const shjAlt = validCandidates.find(
      (h) => h.airportCode === 'SHJ' && h.airportCode !== selected.airportCode
    );

    let explanation: string;
    if (
      selected.airportCode === 'DXB' &&
      shjAlt?.latestYoyGrowthPct !== null &&
      shjAlt?.latestYoyGrowthPct !== undefined
    ) {
      explanation = `Selected DXB (verified press release) over SHJ (+${shjAlt.latestYoyGrowthPct.toFixed(2)}%, secondary summary caveat); RKT (derived 2023) and AUH (absent) excluded.`;
    } else if (selected.airportCode === 'SHJ') {
      explanation =
        'Secondary summary of Sharjah Airport Authority results; verify primary authority release.';
    } else {
      explanation = `${selected.comparabilityNote}; derived baselines and scope breaks excluded.`;
    }

    return { hub: selected, explanation };
  }, [analytics.hubSummaries, analytics.referenceYear, filters.airport]);

  const topIntlMarket = useMemo(() => {
    const rows2023 = dataset.destinationMarkets
      .filter((m) => m.year === 2023 && m.totalPaxThousands !== null)
      .sort((a, b) => (b.totalPaxThousands ?? 0) - (a.totalPaxThousands ?? 0));
    return rows2023[0] ?? null;
  }, [dataset.destinationMarkets]);

  const handleExportAnnualCsv = () => {
    const rows = dataset.airportAnnualSeries.filter(
      (r) =>
        (filters.airport === 'ALL' || r.airportCode === filters.airport) &&
        (filters.year === 'ALL' || r.year === filters.year)
    );
    const cols = [
      'airportCode',
      'year',
      'totalPassengersMillions',
      'yoyGrowthPct',
      'dataStatus',
      'comparabilityFlag',
      'source',
    ];
    const csv = [
      cols.join(','),
      ...rows.map((r) =>
        cols.map((c) => csvCell((r as unknown as Record<string, unknown>)[c])).join(',')
      ),
    ].join('\n');
    downloadBlob('zfw_v3_uae_airports_filtered.csv', csv, 'text/csv;charset=utf-8');
  };

  const handleExportExecutiveSummaryMd = () => {
    const md = [
      '# ZFW Nexus — Executive Analytical Brief',
      '',
      `- **Dataset:** ${dataset.datasetMeta.title}`,
      `- **Reference Year:** ${analytics.referenceYear}`,
      `- **Partial 3-Airport Aggregate (${analytics.referenceYear}):** ${analytics.totalUaePassengersMillions ?? 'N/A'}M (DXB + SHJ + RKT only, not total UAE throughput; AUH ${analytics.referenceYear} absent)`,
      `- **Leading Airport:** ${analytics.leadingHub?.airportCode ?? 'N/A'} (${analytics.leadingHub?.latestPassengersMillions ?? 'N/A'}M)`,
      `- **Leading International Market (DXB 2023):** ${topIntlMarket?.countryName ?? 'N/A'} (${topIntlMarket?.totalPaxThousands ? (topIntlMarket.totalPaxThousands / 1000).toFixed(1) : 'N/A'}M)`,
      '',
      '## Exploratory Decision-Support Ranking',
      '| Rank | Hub | Score | Latest Comparable Vol | 2019 Recovery | Valid YoY |',
      '| :--- | :--- | ---: | ---: | ---: | ---: |',
      ...(v2?.scoredHubs ?? []).map(
        (s) =>
          `| #${s.rank ?? '-'} | ${s.airportCode} | ${s.compositeScore ?? 'N/A'} | ${s.rawMetrics.latestVolumeMillions ?? 'N/A'}M | ${s.rawMetrics.recoveryIndex2019 ?? 'N/A'} | ${s.rawMetrics.latestValidYoYPct !== null ? `${s.rawMetrics.latestValidYoYPct}%` : 'N/A'} |`
      ),
      '',
      '> *Note: Weighted scoring is an exploratory decision-support aid built strictly on public airport passenger traffic data and does not measure luxury retail profitability or HNWI conversion.*',
    ].join('\n');
    downloadBlob('zfw_v3_executive_summary.md', md, 'text/markdown;charset=utf-8');
  };

  const handleExportDecisionScoringCsv = () => {
    if (!v2) return;
    const cols = [
      'rank',
      'airportCode',
      'compositeScore',
      'latestVolumeMillions',
      'recoveryIndex2019',
      'latestValidYoYPct',
      'corridorEvidenceCount',
      'reliabilityPct',
      'missingDimensions',
    ];
    const csv = [
      cols.join(','),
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
        ]
          .map(csvCell)
          .join(',')
      ),
    ].join('\n');
    downloadBlob('zfw_v3_decision_scoring.csv', csv, 'text/csv;charset=utf-8');
  };

  // =========================================================================
  // 1. EXECUTIVE DASHBOARD
  // =========================================================================
  if (section === 'v3-executive') {
    return (
      <div className="space-y-5 v3-animate-enter">
        {/* Four Primary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className={V3_CARD}>
            <div className="flex items-center justify-between gap-2 text-xs text-[#68707C]">
              <span className="font-heading font-semibold text-[12.5px] text-[#515A66]">Leading comparable airport</span>
              <span className="text-[#4E6E66] font-medium shrink-0">GCC #1</span>
            </div>
            <div className="mt-2.5 font-heading text-[26px] sm:text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-[#1E242E] tabular-nums">
              {analytics.leadingHub
                ? `${analytics.leadingHub.airportCode} · ${analytics.leadingHub.latestPassengersMillions?.toFixed(1)}M`
                : 'Unavailable'}
            </div>
            <p className="mt-2 text-xs font-normal text-[#68707C] truncate">
              {analytics.leadingHub
                ? `${analytics.leadingHub.shareOfUaeTotalPct?.toFixed(1) ?? 'N/A'}% of 3-hub ${analytics.referenceYear} aggregate`
                : `No comparable hub volume for ${analytics.referenceYear}`}
            </p>
          </div>

          <div className={V3_CARD}>
            <div className="flex items-center justify-between gap-2 text-xs text-[#68707C]">
              <span className="font-heading font-semibold text-[12.5px] text-[#515A66]">
                {filters.airport === 'ALL'
                  ? 'Latest comparable volume'
                  : `${filters.airport} passenger volume`}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[#B18A4A] font-medium tabular-nums">
                  {analytics.referenceYear}
                </span>
                {filters.airport === 'ALL' && (
                  <InfoTooltip
                    text={`Partial 3-airport aggregate (DXB 92.3M + SHJ 17.1M + RKT 0.66M), not total UAE traffic; AUH ${analytics.referenceYear} is absent in the source CSV.`}
                  />
                )}
              </div>
            </div>
            <div className="mt-2.5 font-heading text-[26px] sm:text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-[#1E242E] tabular-nums">
              {analytics.totalUaePassengersMillions !== null
                ? `${analytics.totalUaePassengersMillions.toFixed(1)}M`
                : 'Unavailable'}
            </div>
            <p className="mt-2 text-xs font-normal text-[#68707C] truncate">
              {filters.airport === 'ALL'
                ? 'Partial 3-airport aggregate, not UAE total'
                : analytics.hubSummaries[0]?.comparabilityNote ?? 'Single-airport record'}
            </p>
          </div>

          <div className={V3_CARD}>
            <div className="flex items-center justify-between gap-2 text-xs text-[#68707C]">
              <span className="font-heading font-semibold text-[12.5px] text-[#515A66]">Latest valid YoY growth</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[#4E6E66] font-medium tabular-nums">
                  {latestValidGrowthSelection.hub
                    ? `${latestValidGrowthSelection.hub.latestYear}`
                    : `${analytics.referenceYear}`}
                </span>
                <InfoTooltip text={latestValidGrowthSelection.explanation} />
              </div>
            </div>
            <div className="mt-2.5 font-heading text-[26px] sm:text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-[#4E6E66] tabular-nums">
              {latestValidGrowthSelection.hub?.latestYoyGrowthPct !== null &&
              latestValidGrowthSelection.hub?.latestYoyGrowthPct !== undefined
                ? `${latestValidGrowthSelection.hub.airportCode} · ${
                    latestValidGrowthSelection.hub.latestYoyGrowthPct >= 0 ? '+' : ''
                  }${latestValidGrowthSelection.hub.latestYoyGrowthPct.toFixed(2)}%`
                : 'Unavailable'}
            </div>
            <p className="mt-2 text-xs font-normal text-[#68707C] truncate">
              {latestValidGrowthSelection.hub
                ? 'Verified YoY · Derived RKT baseline excluded'
                : 'Unavailable due to derived or missing baseline'}
            </p>
          </div>

          <div className={V3_CARD}>
            <div className="flex items-center justify-between gap-2 text-xs text-[#68707C]">
              <span className="font-heading font-semibold text-[12.5px] text-[#515A66]">Leading international market</span>
              <span className="text-[#B18A4A] font-medium tabular-nums shrink-0">DXB 2023</span>
            </div>
            <div className="mt-2.5 font-heading text-[26px] sm:text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-[#1E242E] tabular-nums">
              {topIntlMarket
                ? `${topIntlMarket.countryName} · ${(topIntlMarket.totalPaxThousands! / 1000).toFixed(1)}M`
                : 'N/A'}
            </div>
            <p className="mt-2 text-xs font-normal text-[#68707C] truncate">
              Saudi Arabia 6.7M (GCC #1) · UK 5.9M
            </p>
          </div>
        </div>

        {/* Two Clean Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={V3_CARD}>
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Airport volume comparison
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  Latest comparable single-airport throughput (millions)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSection('v3-airports')}
                className="text-xs font-medium text-[#B18A4A] hover:text-[#1E242E] cursor-pointer shrink-0 transition-colors"
              >
                Explore hubs →
              </button>
            </div>
            <V3HubComparisonChart
              hubSummaries={analytics.hubSummaries}
              annualSeries={dataset.airportAnnualSeries}
              selectedAirport={filters.airport}
            />
          </div>

          <div className={V3_CARD}>
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Passenger trend (2018–2024)
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  Comparable annual movement across UAE airports
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSection('v3-growth')}
                className="text-xs font-medium text-[#B18A4A] hover:text-[#1E242E] cursor-pointer shrink-0 transition-colors"
              >
                Growth audit →
              </button>
            </div>
            <V3GrowthTrajectoryChart
              annualSeries={dataset.airportAnnualSeries}
              selectedAirport={filters.airport}
              strictComparability={strictComparability}
            />
          </div>
        </div>

        {/* Three Compact Insights + Architectural Terminal Visual Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={V3_CARD}>
              <span className="font-heading text-[13px] font-semibold text-[#B18A4A]">
                Flagship opportunity
              </span>
              <p className="mt-2 text-[13.5px] leading-relaxed font-normal text-[#1E242E]/85">
                DXB anchors UAE volume at 92.3M passengers in 2024 (106.8 vs 2019). Its disclosed corridors provide deep multi-year visibility across India, Saudi Arabia, and the UK.
              </p>
            </div>
            <div className={V3_CARD}>
              <span className="font-heading text-[13px] font-semibold text-[#4E6E66]">
                Secondary growth opportunity
              </span>
              <p className="mt-2 text-[13.5px] leading-relaxed font-normal text-[#1E242E]/85">
                SHJ delivered +11.33% growth in 2024 to 17.1M passengers (125.7 recovery index). It leads comparable secondary expansion after DXB.
              </p>
            </div>
            <div className={V3_CARD}>
              <span className="font-heading text-[13px] font-semibold text-[#5A435C]">
                Data limitation
              </span>
              <p className="mt-2 text-[13.5px] leading-relaxed font-normal text-[#1E242E]/85">
                AUH 2023 (22.4M) includes Al Ain and 2024 is absent, while RKT YoY is withheld due to a derived 2023 baseline. Luxury spend per passenger requires retail validation.
              </p>
            </div>
          </div>

          <div className="lg:col-span-4">
            <V3MediaFrame
              imageSrc={airportTerminalImg}
              alt="Modern UAE international airport terminal atrium and luxury retail concourse"
              eyebrow="UAE Concourse Footprint"
              title="Aviation & Luxury Retail Hubs"
              caption="110.1M partial 3-airport 2024 traffic"
              aspectClassName="h-full min-h-[144px] w-full"
            />
          </div>
        </div>

        <ExpandableNotes
          title="Methodology & source caveats"
          notes={[
            '110.1M is a partial 3-airport aggregate (DXB 92.3M + SHJ 17.1M + RKT 0.66M) for 2024, not total UAE passenger traffic.',
            'DXB (+6.24%) is selected as the primary verified 2024 YoY benchmark over SHJ (+11.33%, secondary summary caveat); RKT derived YoY (+26.9%) is rejected.',
            'Integrated datasets: UAE_Airport_Annual_Passenger_Traffic_CLEANED, DXB_Top_Destination_Countries_CLEANED, GCC_Top_Airports_Ranking_2023_CLEANED, and AUH_SHJ_Top_Routes_and_Markets_CLEANED.',
          ]}
        />
      </div>
    );
  }

  // =========================================================================
  // 2. UAE AIRPORTS
  // =========================================================================
  if (section === 'v3-airports') {
    const routeRows = (dataset.auhShjRouteMarkets ?? []).filter(
      (r) =>
        (filters.airport === 'AUH' || filters.airport === 'SHJ'
          ? r.airport === filters.airport
          : r.airport === focusedAirport) &&
        (auhShjPeriod === 'ALL' || r.period === auhShjPeriod)
    );
    const distinctPeriods = [...new Set((dataset.auhShjRouteMarkets ?? []).map((r) => r.period))];

    return (
      <div className="space-y-5 v3-animate-enter">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`${V3_CARD} lg:col-span-5`}>
            <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
              Absolute hub comparison
            </h2>
            <p className="text-xs text-[#68707C] mt-0.5 mb-3">
              Latest comparable single-airport passenger volumes
            </p>
            <V3HubComparisonChart
              hubSummaries={analytics.hubSummaries}
              annualSeries={dataset.airportAnnualSeries}
              selectedAirport={filters.airport}
            />
          </div>

          <div className={`${V3_CARD} lg:col-span-7 overflow-x-auto`}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Hub profile &amp; audit table
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  Select any hub row to inspect disclosed routes or destination markets
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportAnnualCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#132030] text-white text-xs font-medium hover:bg-[#1E3148] cursor-pointer shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#B18A4A]" />
                <span>Export CSV</span>
              </button>
            </div>
            <table className="w-full text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-[#E6DFD1] text-left text-xs font-semibold text-[#68707C]">
                  <th className="py-2 pr-2">Hub</th>
                  <th className="py-2 px-2 text-right">Latest comp.</th>
                  <th className="py-2 px-2 text-right">Share</th>
                  <th className="py-2 px-2 text-right">Valid YoY</th>
                  <th className="py-2 pl-2">Audit disclosure</th>
                </tr>
              </thead>
              <tbody>
                {analytics.hubSummaries.map((h) => {
                  const active = focusedAirport === h.airportCode;
                  return (
                    <tr
                      key={h.airportCode}
                      onClick={() => onSelectAirport(h.airportCode)}
                      className={`border-b border-[#EFE8DA] cursor-pointer transition-colors ${
                        active ? 'bg-[#F7F3EC]' : 'hover:bg-[#FAF7F1]'
                      }`}
                    >
                      <td className="py-2.5 pr-2 font-heading font-semibold text-[#1E242E]">
                        {h.airportCode}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[#1E242E]">
                        {h.latestPassengersMillions !== null
                          ? `${h.latestPassengersMillions.toFixed(2)}M (${h.latestYear})`
                          : h.latestComparableYear
                            ? `${
                                dataset.airportAnnualSeries.find(
                                  (r) =>
                                    r.airportCode === h.airportCode &&
                                    r.year === h.latestComparableYear
                                )?.totalPassengersMillions?.toFixed(2) ?? 'N/A'
                              }M (${h.latestComparableYear})`
                            : 'N/A'}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[#68707C]">
                        {h.shareOfUaeTotalPct !== null ? `${h.shareOfUaeTotalPct.toFixed(1)}%` : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right tabular-nums font-medium ${
                          h.latestYoyGrowthPct !== null ? 'text-[#4E6E66]' : 'text-[#5A435C]'
                        }`}
                      >
                        {h.latestYoyGrowthPct !== null
                          ? `${h.latestYoyGrowthPct > 0 ? '+' : ''}${h.latestYoyGrowthPct.toFixed(1)}%`
                          : 'Unavailable'}
                      </td>
                      <td className="py-2.5 pl-2 text-xs text-[#68707C] max-w-[240px]">
                        {h.comparabilityNote}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className={V3_CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                Route &amp; market drill-down · {focusedAirport}
              </h2>
              <p className="text-xs text-[#68707C] mt-0.5">
                {focusedAirport === 'DXB'
                  ? 'Top international destination countries reported for DXB (2023)'
                  : focusedAirport === 'RKT'
                    ? 'No country or route breakdown is reported for RKT'
                    : `Segmented ${focusedAirport} route slices by reporting period`}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 rounded-lg bg-[#ECE5D7] p-1">
                {(['DXB', 'AUH', 'SHJ', 'RKT'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onSelectAirport(code)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      focusedAirport === code
                        ? 'bg-[#132030] text-white'
                        : 'text-[#68707C] hover:text-[#1E242E]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDrillExpanded((v) => !v)}
                className="p-1.5 rounded-lg border border-[#E6DFD1] text-[#1E242E] hover:bg-[#FAF7F1] cursor-pointer transition-colors"
                aria-label="Toggle drill-down details"
              >
                {drillExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {drillExpanded && (
            <div className="mt-4 pt-3 border-t border-[#EFE8DA]">
              {focusedAirport === 'DXB' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                  {dataset.destinationMarkets
                    .filter((m) => m.year === 2023)
                    .map((m) => (
                      <div key={m.countryCode} className={`p-3 ${V3_SUBCARD}`}>
                        <div className="flex justify-between text-xs font-medium">
                          <span className="text-[#B18A4A] tabular-nums">#{m.rank}</span>
                          <span className={m.tier === 'GCC' ? 'text-[#4E6E66]' : 'text-[#5A435C]'}>
                            {m.tier}
                          </span>
                        </div>
                        <div className="mt-1 font-heading font-semibold text-sm text-[#1E242E]">
                          {m.countryName}
                        </div>
                        <div className="mt-0.5 text-xs font-medium tabular-nums text-[#4E6E66]">
                          {m.totalPaxThousands !== null
                            ? `${(m.totalPaxThousands / 1000).toFixed(1)}M`
                            : 'N/A'}
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {(focusedAirport === 'AUH' || focusedAirport === 'SHJ') && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#68707C] font-medium">Period:</span>
                    <select
                      value={auhShjPeriod}
                      onChange={(e) => setAuhShjPeriod(e.target.value)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E] cursor-pointer"
                    >
                      <option value="ALL">All periods</option>
                      {distinctPeriods.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="overflow-x-auto max-h-60">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#E6DFD1] text-left text-xs font-medium text-[#68707C]">
                          <th className="py-1.5 pr-2">Period</th>
                          <th className="py-1.5 px-2">Type</th>
                          <th className="py-1.5 px-2">Market / route</th>
                          <th className="py-1.5 px-2 text-right">Passengers</th>
                          <th className="py-1.5 pl-2">Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {routeRows.map((r, idx) => (
                          <tr key={idx} className="border-b border-[#EFE8DA]">
                            <td className="py-1.5 pr-2 text-[#68707C] tabular-nums">
                              {r.period}
                            </td>
                            <td className="py-1.5 px-2 font-medium text-[#B18A4A]">
                              {r.metricType}
                            </td>
                            <td className="py-1.5 px-2 font-medium text-[#1E242E]">{r.name}</td>
                            <td className="py-1.5 px-2 text-right tabular-nums text-[#1E242E]">
                              {r.passengers !== null
                                ? r.passengers.toLocaleString()
                                : 'Not disclosed'}
                            </td>
                            <td className="py-1.5 pl-2 text-[#68707C]">{r.auditNote}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {focusedAirport === 'RKT' && (
                <p className="text-xs text-[#68707C]">
                  RKT appears only in annual aggregate volume rows (2013, 2023 derived, 2024). Country-level corridor attribution is unavailable.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. GLOBAL MARKETS
  // =========================================================================
  if (section === 'v3-markets') {
    const dxbRows = dataset.destinationMarkets.filter(
      (m) =>
        m.year === dxbCountryYear &&
        (marketTierView === 'ALL' || m.tier === marketTierView)
    );

    return (
      <div className="space-y-5 v3-animate-enter">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={V3_CARD}>
            <div className="mb-3">
              <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                GCC &amp; regional airport benchmark (2023)
              </h2>
              <p className="text-xs text-[#68707C] mt-0.5">
                DXB leads at 86.88M; AUH+Al Ain and Istanbul carry explicit scope labels
              </p>
            </div>
            <V3GccBenchmarkChart records={dataset.gccBenchmark2023 ?? []} />
          </div>

          <div className={V3_CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  DXB destination markets
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  India leads scale (11.9M); Saudi Arabia leads GCC growth (+36.7% YoY)
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1 rounded-lg bg-[#ECE5D7] p-1">
                  {[2023, 2022, 2018].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setDxbCountryYear(yr)}
                      className={`px-2 py-1 rounded-md text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                        dxbCountryYear === yr
                          ? 'bg-[#132030] text-white'
                          : 'text-[#68707C] hover:text-[#1E242E]'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
                <select
                  value={marketTierView}
                  onChange={(e) =>
                    setMarketTierView(e.target.value as 'ALL' | 'GCC' | 'International')
                  }
                  className="px-2 py-1.5 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs font-medium text-[#1E242E] cursor-pointer"
                >
                  <option value="ALL">All tiers</option>
                  <option value="GCC">GCC</option>
                  <option value="International">International</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DFD1] text-left text-xs font-semibold text-[#68707C]">
                    <th className="py-2 pr-2">Rank</th>
                    <th className="py-2 px-2">Country</th>
                    <th className="py-2 px-2">Tier</th>
                    <th className="py-2 px-2 text-right">Volume</th>
                    <th className="py-2 pl-2 text-right">Year</th>
                  </tr>
                </thead>
                <tbody>
                  {dxbRows.map((m) => (
                    <tr key={`${m.year}-${m.countryCode}`} className="border-b border-[#EFE8DA]">
                      <td className="py-2 pr-2 font-medium text-[#B18A4A] tabular-nums">
                        #{m.rank ?? '-'}
                      </td>
                      <td className="py-2 px-2 font-heading font-semibold text-[#1E242E]">{m.countryName}</td>
                      <td className="py-2 px-2">
                        <span
                          className={`text-xs font-medium ${
                            m.tier === 'GCC' ? 'text-[#4E6E66]' : 'text-[#5A435C]'
                          }`}
                        >
                          {m.tier}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums font-semibold text-[#1E242E]">
                        {m.totalPaxThousands !== null
                          ? `${(m.totalPaxThousands / 1000).toFixed(1)}M`
                          : 'N/A'}
                      </td>
                      <td className="py-2 pl-2 text-right tabular-nums text-[#68707C]">
                        {m.year}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Airport Retail & Travel Corridor Visual Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-4">
            <V3MediaFrame
              imageSrc={luxuryMarketsImg}
              alt="Luxury fine jewellery and watch retail corridor showcase"
              eyebrow="Travel Retail Corridors"
              title="International Luxury Demand"
              caption="India 11.9M · Saudi Arabia 6.7M · UK 5.9M"
              aspectClassName="h-full min-h-[124px] w-full"
            />
          </div>
          <div className={`${V3_CARD} lg:col-span-8 flex flex-col justify-center`}>
            <span className="font-heading text-[13px] font-semibold text-[#B18A4A]">
              Country corridor intelligence
            </span>
            <p className="mt-2 text-[13.5px] text-[#1E242E]/85 leading-relaxed font-normal">
              DXB captures high-frequency luxury travellers across South Asia (India 11.9M), GCC neighbours led by Saudi Arabia (6.7M, +36.7% YoY), and Europe (UK 5.9M). Country-level corridor data is published exclusively for DXB in the current dataset.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4. GROWTH INTELLIGENCE
  // =========================================================================
  if (section === 'v3-growth') {
    const validYoyRows = dataset.airportAnnualSeries
      .filter(
        (r) =>
          (filters.airport === 'ALL' || r.airportCode === filters.airport) &&
          r.year >= 2019
      )
      .sort((a, b) => b.year - a.year || a.airportCode.localeCompare(b.airportCode));

    return (
      <div className="space-y-5 v3-animate-enter">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={V3_CARD}>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  {growthChartMode === 'recovery'
                    ? '2019 baseline recovery'
                    : 'Multi-year passenger trend'}
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  {growthChartMode === 'recovery'
                    ? 'Indexed to 2019 = 100.0 across comparable hubs'
                    : 'Comparable annual movement (2018–2024)'}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-[#ECE5D7] p-1">
                <button
                  type="button"
                  onClick={() => setGrowthChartMode('recovery')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    growthChartMode === 'recovery'
                      ? 'bg-[#132030] text-white'
                      : 'text-[#68707C] hover:text-[#1E242E]'
                  }`}
                >
                  2019 index
                </button>
                <button
                  type="button"
                  onClick={() => setGrowthChartMode('trajectory')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    growthChartMode === 'trajectory'
                      ? 'bg-[#132030] text-white'
                      : 'text-[#68707C] hover:text-[#1E242E]'
                  }`}
                >
                  Volume curve
                </button>
              </div>
            </div>

            {growthChartMode === 'recovery' ? (
              <V3BaselineRecoveryChart baselines={analytics.baseline2019} animateDraw />
            ) : (
              <V3GrowthTrajectoryChart
                annualSeries={dataset.airportAnnualSeries}
                selectedAirport={filters.airport}
                strictComparability={strictComparability}
                animateDraw
              />
            )}

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {analytics.baseline2019.map((b) => {
                const latest = [...b.comparisons]
                  .filter((c) => c.recoveryIndex2019Eq100 !== null && c.isComparableSingleAirport)
                  .sort((a, b) => b.year - a.year)[0];
                return (
                  <div key={b.airportCode} className={`p-2.5 ${V3_SUBCARD}`}>
                    <div className="font-heading text-xs font-semibold text-[#68707C]">
                      {b.airportCode}
                    </div>
                    <div className="font-heading font-bold text-base text-[#1E242E] tabular-nums mt-0.5">
                      {latest ? `${latest.recoveryIndex2019Eq100}` : 'No 2019'}
                    </div>
                    <div
                      className={`text-xs font-medium ${
                        latest ? 'text-[#4E6E66]' : 'text-[#5A435C]'
                      }`}
                    >
                      {latest ? `${latest.year}` : 'Excluded'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={V3_CARD}>
            <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
              Consecutive-year YoY audit
            </h2>
            <p className="text-xs text-[#68707C] mt-0.5 mb-3">
              Derived baselines and non-comparable scope shifts are suppressed
            </p>
            <div className="overflow-x-auto max-h-[340px]">
              <table className="w-full text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DFD1] text-left text-xs font-semibold text-[#68707C]">
                    <th className="py-1.5 pr-2">Hub</th>
                    <th className="py-1.5 px-2">Year</th>
                    <th className="py-1.5 px-2 text-right">Volume</th>
                    <th className="py-1.5 px-2 text-right">Valid YoY</th>
                    <th className="py-1.5 pl-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {validYoyRows.map((r) => {
                    const suppressed = r.isComparableSingleAirport === false;
                    const priorRow = dataset.airportAnnualSeries.find(
                      (p) => p.airportCode === r.airportCode && p.year === r.year - 1
                    );
                    const priorDerived = Boolean(
                      priorRow &&
                        `${priorRow.auditNote ?? ''} ${priorRow.source ?? ''}`
                          .toLowerCase()
                          .includes('derived')
                    );
                    return (
                      <tr
                        key={`${r.airportCode}-${r.year}`}
                        className="border-b border-[#EFE8DA] hover:bg-[#FAF7F1]"
                      >
                        <td className="py-1.5 pr-2 font-heading font-semibold text-[#1E242E]">
                          {r.airportCode}
                        </td>
                        <td className="py-1.5 px-2 tabular-nums text-[#68707C]">{r.year}</td>
                        <td className="py-1.5 px-2 text-right tabular-nums text-[#1E242E]">
                          {r.totalPassengersMillions !== null
                            ? `${r.totalPassengersMillions.toFixed(2)}M`
                            : 'N/A'}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-right tabular-nums font-medium ${
                            suppressed || r.yoyGrowthPct === null
                              ? 'text-[#5A435C]'
                              : r.yoyGrowthPct >= 0
                                ? 'text-[#4E6E66]'
                                : 'text-[#5A435C]'
                          }`}
                        >
                          {suppressed
                            ? 'Suppressed'
                            : r.yoyGrowthPct === null
                              ? 'Unavailable'
                              : `${r.yoyGrowthPct > 0 ? '+' : ''}${r.yoyGrowthPct.toFixed(2)}%`}
                        </td>
                        <td className="py-1.5 pl-2 text-[#68707C]">
                          {suppressed
                            ? 'Scope break (Al Ain incl.)'
                            : r.yoyGrowthPct === null && priorDerived
                              ? `Derived ${r.year - 1} baseline`
                              : r.dataStatus}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <ExpandableNotes
          title="2019 baseline & YoY methodology notes"
          notes={[
            'AUH 2019 uses an arrivals-based 2x proxy estimate (21.2M); RKT lacks a 2019 baseline row and is excluded from recovery indexing.',
            'RKT 2024 YoY is withheld because its 2023 passenger count (0.52M) is backward-derived from a secondary report.',
          ]}
        />
      </div>
    );
  }

  // =========================================================================
  // 5. FORECAST & ANOMALIES
  // =========================================================================
  if (section === 'v3-forecast') {
    const dualForecasts = (v2?.dualWindowForecasts ?? []).filter((f) =>
      forecastWindow === 'post'
        ? f.windowLabel.startsWith('Post-COVID')
        : f.windowLabel.startsWith('Full Comparable')
    );

    const activeAnomalyList =
      anomalyTab === 'shocks'
        ? v2?.detectedAnomalies ?? []
        : v2?.reportingLimitations ?? [];

    return (
      <div className="space-y-5 v3-animate-enter">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={V3_CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Exploratory forecast eligibility
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  Linear OLS requires n ≥ 4 and R² ≥ 0.70 without series breaks
                </p>
              </div>
              <div className="flex items-center gap-1 bg-[#ECE5D7] p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setForecastWindow('post')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    forecastWindow === 'post'
                      ? 'bg-[#132030] text-white'
                      : 'text-[#68707C] hover:text-[#1E242E]'
                  }`}
                >
                  Post-2021
                </button>
                <button
                  type="button"
                  onClick={() => setForecastWindow('full')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    forecastWindow === 'full'
                      ? 'bg-[#132030] text-white'
                      : 'text-[#68707C] hover:text-[#1E242E]'
                  }`}
                >
                  Full history
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {dualForecasts.map((f) => (
                <div
                  key={`${f.airportCode}-${f.windowLabel}`}
                  className={`p-3 ${V3_SUBCARD}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-semibold text-sm text-[#1E242E]">
                      {f.airportCode}
                    </span>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        f.defensible ? 'text-[#4E6E66]' : 'text-[#5A435C]'
                      }`}
                    >
                      {f.defensible
                        ? `Eligible · ${f.targetYear}: ${f.nextYearForecastMillions?.toFixed(1)}M (±${f.indicativeBandPlusMinusMillions?.toFixed(1)}M)`
                        : 'Suppressed'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#68707C] leading-relaxed">
                    {f.reason}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className={V3_CARD}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Anomalies &amp; reporting gaps
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  Traffic shocks separated from dataset scope breaks
                </p>
              </div>
              <div className="flex items-center gap-1 bg-[#ECE5D7] p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAnomalyTab('shocks')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors tabular-nums ${
                    anomalyTab === 'shocks'
                      ? 'bg-[#132030] text-white'
                      : 'text-[#68707C] hover:text-[#1E242E]'
                  }`}
                >
                  Shocks ({v2?.detectedAnomalies.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setAnomalyTab('gaps')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors tabular-nums ${
                    anomalyTab === 'gaps'
                      ? 'bg-[#132030] text-white'
                      : 'text-[#68707C] hover:text-[#1E242E]'
                  }`}
                >
                  Gaps ({v2?.reportingLimitations.length ?? 0})
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {activeAnomalyList.map((a, idx) => (
                <div key={idx} className={`p-3 ${V3_SUBCARD} text-xs`}>
                  <div className="flex justify-between gap-2">
                    <span className="font-heading font-semibold text-[#1E242E] tabular-nums">
                      {a.airportCode} · {a.year}
                    </span>
                    <span
                      className={`font-medium ${
                        anomalyTab === 'shocks' ? 'text-[#5A435C]' : 'text-[#4E6E66]'
                      }`}
                    >
                      {a.anomalyType}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#68707C]">{a.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. DECISION STUDIO
  // =========================================================================
  if (section === 'v3-decision') {
    const applyScenario = (next: ScoringWeights) => onChangeWeights({ ...next });
    const resetWeights = () =>
      onChangeWeights({
        scale: 30,
        recovery: 20,
        momentum: 15,
        marketDepth: 20,
        reliability: 15,
      });

    const activeMatrix = v2?.sensitivityByCriterion[sweepCriterion];

    return (
      <div className="space-y-5 v3-animate-enter">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left Workbench: Weight Controls, Scenarios & Hub Ranking */}
          <div className={`${V3_CARD} xl:col-span-5 space-y-4`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Hub scoring &amp; weights
                </h2>
                <p className="text-xs text-[#68707C] mt-0.5">
                  Adjust criteria weights to evaluate traffic-based hub priority
                </p>
              </div>
              <button
                type="button"
                onClick={resetWeights}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6DFD1] text-xs font-medium text-[#1E242E] hover:bg-[#FAF7F1] cursor-pointer shrink-0 transition-colors"
              >
                <RotateCcw className="w-3 h-3 text-[#B18A4A]" />
                <span>Reset</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(v2?.scenarios ?? []).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => applyScenario(sc.weights)}
                  className="px-2.5 py-1 rounded-md bg-[#FAF7F1] border border-[#E6DFD1] hover:border-[#B18A4A] text-xs font-medium text-[#1E242E] cursor-pointer transition-colors"
                  title={sc.objective}
                >
                  {sc.name.replace(/^Scenario [A-D]: /, '')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 pt-1">
              {(
                [
                  { key: 'scale', label: 'Passenger scale' },
                  { key: 'recovery', label: '2019 recovery' },
                  { key: 'momentum', label: 'YoY momentum' },
                  { key: 'marketDepth', label: 'Corridor depth' },
                  { key: 'reliability', label: 'Data reliability' },
                ] as const
              ).map((c) => (
                <label key={c.key} className="block text-xs">
                  <div className="flex justify-between mb-0.5">
                    <span className="text-[#1E242E]/85 font-medium">{c.label}</span>
                    <span className="font-semibold text-[#1E242E] tabular-nums">
                      {weights[c.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={weights[c.key]}
                    onChange={(e) =>
                      onChangeWeights({ ...weights, [c.key]: Number(e.target.value) })
                    }
                    className="w-full accent-[#132030] cursor-pointer"
                  />
                </label>
              ))}

              <div className="flex flex-col justify-end gap-1.5 text-xs">
                <label className="inline-flex items-center gap-2 text-[#1E242E]/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={strictComparability}
                    onChange={(e) => onToggleStrictComparability(e.target.checked)}
                    className="accent-[#132030]"
                  />
                  <span>Strict single-hub comparability</span>
                </label>
                <select
                  value={missingMode}
                  onChange={(e) =>
                    onChangeMissingMode(e.target.value as MissingCriterionMode)
                  }
                  className="px-2 py-1 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E] cursor-pointer"
                >
                  <option value="penalize_zero">Missing: penalize zero</option>
                  <option value="renormalize_available">Missing: re-normalize</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EFE8DA]">
              <div className="flex items-center justify-between text-xs text-[#68707C] mb-2">
                <span className="font-heading font-semibold text-[#1E242E]">Exploratory ranking</span>
                <button
                  type="button"
                  onClick={handleExportDecisionScoringCsv}
                  className="text-[#B18A4A] hover:text-[#1E242E] cursor-pointer font-medium transition-colors"
                >
                  Export CSV ↓
                </button>
              </div>
              <div className="space-y-2">
                {(v2?.scoredHubs ?? []).map((hub) => (
                  <div
                    key={hub.airportCode}
                    onClick={() => onSelectAirport(hub.airportCode)}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      focusedAirport === hub.airportCode
                        ? 'bg-[#F7F3EC] border-[#B18A4A]'
                        : 'bg-[#FAF7F1] border-[#EAE2D3] hover:border-[#B18A4A]/65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[13px]">
                      <div className="flex items-center gap-2">
                        <span className="text-[#B18A4A] font-semibold tabular-nums">
                          #{hub.rank ?? '-'}
                        </span>
                        <span className="font-heading font-semibold text-[#1E242E]">
                          {hub.airportCode}
                        </span>
                        {hub.missingDimensions.length > 0 && (
                          <span className="text-xs text-[#5A435C]">
                            · {hub.missingDimensions.length} gap{hub.missingDimensions.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <span className="font-heading font-bold text-[#1E242E] tabular-nums">
                        {hub.compositeScore !== null ? hub.compositeScore.toFixed(1) : 'N/A'} / 100
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-sm bg-[#EAE2D3] overflow-hidden">
                      <div
                        className="h-full bg-[#132030] transition-all duration-300"
                        style={{ width: `${hub.compositeScore ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Stage: Sensitivity Chart First + Secondary 3D View + Luxury Boutique Panel */}
          <div className={`${V3_CARD} xl:col-span-7 flex flex-col justify-between gap-4`}>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-[#ECE5D7] p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDecisionVisualTab('sensitivity')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      decisionVisualTab === 'sensitivity'
                        ? 'bg-[#132030] text-white'
                        : 'text-[#68707C] hover:text-[#1E242E]'
                    }`}
                  >
                    <LineChart className="w-3.5 h-3.5" />
                    <span>Sensitivity analysis</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionVisualTab('3d')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      decisionVisualTab === '3d'
                        ? 'bg-[#132030] text-white'
                        : 'text-[#68707C] hover:text-[#1E242E]'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>3D view</span>
                  </button>
                </div>

                {decisionVisualTab === 'sensitivity' && (
                  <select
                    value={sweepCriterion}
                    onChange={(e) => setSweepCriterion(e.target.value as ScoringCriterionKey)}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E] cursor-pointer"
                  >
                    <option value="scale">Sweep: passenger scale</option>
                    <option value="recovery">Sweep: 2019 recovery</option>
                    <option value="momentum">Sweep: YoY momentum</option>
                    <option value="marketDepth">Sweep: corridor depth</option>
                    <option value="reliability">Sweep: reliability</option>
                  </select>
                )}
              </div>

              {decisionVisualTab === 'sensitivity' && activeMatrix ? (
                <div className="space-y-3 pt-1">
                  <V3SensitivityChart
                    matrix={activeMatrix}
                    activeWeightPct={weights[sweepCriterion]}
                  />
                  <div className={`p-3 ${V3_SUBCARD} text-xs text-[#68707C]`}>
                    {activeMatrix.leaderInvariantAcrossSweep
                      ? `Top rank (#1 DXB) holds across 0–100% weight sweeps on ${activeMatrix.label}.`
                      : `Rank crossovers: ${activeMatrix.crossovers
                          .slice(0, 2)
                          .map((c) => `${c.weightPct}% (${c.description})`)
                          .join('; ')}.`}
                  </div>
                </div>
              ) : (
                <V3ThreeHubScene
                  scoredHubs={v2?.scoredHubs ?? []}
                  selectedHub={focusedAirport}
                  onSelectHub={onSelectAirport}
                />
              )}
            </div>

            {/* Luxury Jewellery & Watch Boutique Visual Panel */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
              <div className="md:col-span-5">
                <V3MediaFrame
                  imageSrc={boutiqueSalonImg}
                  alt="ZFW private fine jewellery and watch boutique salon inside an international terminal"
                  eyebrow="ZFW Boutique Concept"
                  title="Airside Private Salon"
                  aspectClassName="h-[108px] w-full"
                />
              </div>
              <div className={`md:col-span-7 p-3.5 ${V3_SUBCARD} flex items-start gap-2 text-xs text-[#68707C]`}>
                <AlertTriangle className="w-3.5 h-3.5 text-[#B18A4A] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="font-semibold text-[#1E242E]">Commercial scope note:</strong> Scores reflect passenger scale, growth, corridor depth, and data completeness only; validate lease economics and HNWI spend prior to store commitment.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. DATA & EVIDENCE
  // =========================================================================
  return (
    <div className="space-y-5 v3-animate-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-[#ECE5D7] p-1 rounded-lg">
          {(
            [
              { id: 'sources', label: 'Source registry' },
              { id: 'methods', label: 'Methodology' },
              { id: 'feedback', label: `Stakeholder log (${feedbackLog.length})` },
              { id: 'exports', label: 'Exports' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setEvidenceTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                evidenceTab === t.id
                  ? 'bg-[#132030] text-white'
                  : 'text-[#68707C] hover:text-[#1E242E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {evidenceTab === 'sources' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={V3_CARD}>
            <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E] mb-3">
              Integrated cleaned CSV sources
            </h2>
            <div className="space-y-2.5">
              {dataset.sourceRegistry.map((src) => (
                <div key={src.id} className={`p-3 ${V3_SUBCARD} text-xs`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="font-heading font-semibold text-[#1E242E] break-all min-w-0">
                      {src.sourceName}
                    </span>
                    <span className="text-[#4E6E66] font-medium tabular-nums shrink-0">
                      {src.yearsCovered}
                    </span>
                  </div>
                  <p className="mt-1 text-[#68707C] leading-relaxed">
                    {src.reportingCaveats}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className={V3_CARD}>
            <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E] mb-3">
              Cleaning &amp; audit summary
            </h2>
            <div className="space-y-2">
              {(dataset.dataAuditSummary ?? []).map((row, idx) => (
                <div key={idx} className={`p-3 ${V3_SUBCARD} text-xs`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="font-heading font-semibold text-[#1E242E] break-all min-w-0">
                      {row.file}
                    </span>
                    <span className="text-[#B18A4A] font-medium tabular-nums shrink-0">
                      {row.rows} rows
                    </span>
                  </div>
                  <p className="mt-1 text-[#68707C] leading-relaxed">{row.handlingDecision}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {evidenceTab === 'methods' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={V3_CARD}>
            <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E] mb-3">
              Formulas &amp; analytical rules
            </h2>
            <div className="space-y-2.5">
              {dataset.methodologyNotes.slice(0, 5).map((m) => (
                <div key={m.id} className={`p-3 ${V3_SUBCARD} text-xs`}>
                  <div className="font-heading font-semibold text-[#1E242E]">{m.title}</div>
                  <p className="mt-1 text-[#68707C] leading-relaxed">{m.summary}</p>
                  {m.formulaOrRule && (
                    <code className="mt-1.5 block font-mono text-xs text-[#5A435C] break-words">
                      {m.formulaOrRule}
                    </code>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={V3_CARD}>
            <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E] mb-3">
              Verification &amp; data governance
            </h2>
            <div className="space-y-2.5 text-xs text-[#68707C]">
              <div className="p-3 rounded-lg bg-[#4E6E66]/8 border border-[#4E6E66]/25">
                <div className="font-heading font-semibold text-[#4E6E66]">
                  Automated test suite · 11 Python + 2 TypeScript tests
                </div>
                <p className="mt-1 leading-relaxed text-[#1E242E]/80">
                  Verifies RKT derived-baseline YoY exclusion, null preservation on undisclosed SHJ routes, strict AUH 2023 non-comparability, RKT 2019 gap handling, and OLS R² suppression.
                </p>
              </div>
              <div className={`p-3 ${V3_SUBCARD}`}>
                <div className="font-heading font-semibold text-[#1E242E]">
                  Data integrity guarantees
                </div>
                <p className="mt-1 leading-relaxed">
                  Missing values remain explicit rather than imputed; partial 3-airport aggregates are distinguished from national totals across all charts and exports.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {evidenceTab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleSubmitFeedback} className={`${V3_CARD} lg:col-span-5 space-y-3`}>
            <div>
              <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                Record stakeholder review
              </h2>
              <p className="text-xs text-[#68707C] mt-0.5">
                Log evaluation notes directly in this browser session
              </p>
            </div>
            <label className="block text-xs">
              <span className="text-[#1E242E] font-medium">Reviewer role</span>
              <input
                type="text"
                required
                placeholder="e.g., Retail Strategy Director"
                value={fbRole}
                onChange={(e) => setFbRole(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="text-[#1E242E] font-medium">Edition</span>
                <select
                  value={fbEdition}
                  onChange={(e) => setFbEdition(e.target.value as 'V1' | 'V2' | 'V3')}
                  className="mt-1 w-full px-2.5 py-2 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E]"
                >
                  <option value="V3">V3</option>
                  <option value="V2">V2</option>
                  <option value="V1">V1</option>
                </select>
              </label>
              <label className="block text-xs">
                <span className="text-[#1E242E] font-medium">Clarity rating</span>
                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(Number(e.target.value))}
                  className="mt-1 w-full px-2.5 py-2 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E] tabular-nums"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs">
              <span className="text-[#1E242E] font-medium">Observation</span>
              <textarea
                required
                rows={3}
                placeholder="Record comment or requested refinement..."
                value={fbObservation}
                onChange={(e) => setFbObservation(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-[#FAF7F1] border border-[#E6DFD1] text-xs text-[#1E242E]"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#132030] text-white text-xs font-medium hover:bg-[#1E3148] cursor-pointer transition-colors"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[#B18A4A]" />
              <span>Save note</span>
            </button>
          </form>

          <div className={`${V3_CARD} lg:col-span-7 flex flex-col justify-between`}>
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E]">
                  Session evaluation log
                </h2>
                {feedbackLog.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        'zfw_stakeholder_feedback.json',
                        JSON.stringify(feedbackLog, null, 2),
                        'application/json'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#132030] text-white text-xs font-medium cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-[#B18A4A]" />
                    <span>Export log</span>
                  </button>
                )}
              </div>

              {feedbackLog.length === 0 ? (
                <div className="p-6 rounded-lg bg-[#FAF7F1] border border-dashed border-[#E6DFD1] text-center text-xs text-[#68707C]">
                  No stakeholder reviews recorded in this session yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {feedbackLog.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 ${V3_SUBCARD} text-xs flex items-start justify-between gap-3`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-heading font-semibold text-[#1E242E]">{item.reviewerRole}</span>
                          <span className="text-[#B18A4A] font-medium">{item.editionReviewed}</span>
                          <span className="text-[#4E6E66] font-medium tabular-nums">
                            {item.clarityRating}/5
                          </span>
                        </div>
                        <p className="mt-1 text-[#68707C]">{item.observation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          persistFeedback(feedbackLog.filter((f) => f.id !== item.id))
                        }
                        className="text-[#68707C] hover:text-[#5A435C] cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {evidenceTab === 'exports' && (
        <div className={V3_CARD}>
          <h2 className="font-heading text-[17.5px] font-semibold tracking-[-0.015em] text-[#1E242E] mb-1">
            Downloadable datasets &amp; briefs
          </h2>
          <p className="text-xs text-[#68707C] mb-4">
            Export filtered analytical tables and markdown summaries from the active state
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={handleExportAnnualCsv}
              className="p-4 rounded-xl bg-[#FAF7F1] border border-[#E6DFD1] hover:border-[#B18A4A] text-left cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-5 h-5 text-[#B18A4A] mb-2" />
              <div className="font-heading font-semibold text-sm text-[#1E242E]">Filtered UAE annual CSV</div>
              <p className="mt-1 text-xs font-normal text-[#68707C]">
                Active airport and year rows with comparability flags
              </p>
            </button>

            <button
              type="button"
              onClick={handleExportDecisionScoringCsv}
              className="p-4 rounded-xl bg-[#FAF7F1] border border-[#E6DFD1] hover:border-[#B18A4A] text-left cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-5 h-5 text-[#4E6E66] mb-2" />
              <div className="font-heading font-semibold text-sm text-[#1E242E]">Decision Studio scores CSV</div>
              <p className="mt-1 text-xs font-normal text-[#68707C]">
                Live weighted hub scores, criteria, and gap flags
              </p>
            </button>

            <button
              type="button"
              onClick={handleExportExecutiveSummaryMd}
              className="p-4 rounded-xl bg-[#132030] text-white border border-[#132030] hover:bg-[#1E3148] text-left cursor-pointer transition-colors"
            >
              <FileText className="w-5 h-5 text-[#B18A4A] mb-2" />
              <div className="font-heading font-semibold text-sm">Executive summary (.md)</div>
              <p className="mt-1 text-xs font-normal text-[#F7F3EC]/80">
                Clean brief with verified KPIs and scope caveats
              </p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
