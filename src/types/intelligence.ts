export type DataStatus = 'demo' | 'verified' | 'estimated' | 'missing';

export type AirportCode = 'DXB' | 'AUH' | 'SHJ' | 'RKT';

export type MarketTier = 'GCC' | 'International';

export type DashboardEdition = 'v1' | 'v2' | 'v3';

export type ModuleId =
  | 'overview'
  | 'airports'
  | 'markets'
  | 'growth'
  | 'volume'
  | 'destinations'
  | 'quality'
  | 'recommendations'
  | 'methodology';

export interface DatasetMeta {
  datasetId: string;
  title: string;
  isDemoMode: boolean;
  preparedBy: string;
  schemaVersion: string;
  lastUpdated: string;
  coverageYears: number[];
  disclaimer: string;
}

export interface AirportProfile {
  code: AirportCode;
  name: string;
  emirate: string;
  operator: string;
  terminalProfile: string;
  luxuryConcourseReadiness: string;
  primaryCarrierStructure: string;
  retailFootprintNotes: string;
  dataStatus: DataStatus;
  source: string;
}

export interface AirportAnnualRecord {
  airportCode: AirportCode;
  airportLabel?: string;
  year: number;
  totalPassengersMillions: number | null;
  internationalSharePct: number | null;
  transitSharePct: number | null;
  yoyGrowthPct: number | null;
  dataStatus: DataStatus;
  source: string;
  confidenceNote: string;
  sourceQualityFlag?: string;
  comparabilityFlag?: string;
  auditNote?: string;
  isComparableSingleAirport?: boolean;
  isEstimatedOrDerived?: boolean;
  externalPrimarySourceCheck?: string;
  verifiedReferenceValueMillion?: number | null;
}

export interface DestinationMarketRecord {
  countryCode: string;
  countryName: string;
  region: string;
  tier: MarketTier;
  year: number;
  rank?: number | null;
  totalPaxThousands: number | null;
  yoyGrowthPct: number | null;
  dxbPaxThousands: number | null;
  auhPaxThousands: number | null;
  shjPaxThousands: number | null;
  rktPaxThousands?: number | null;
  dataStatus: DataStatus;
  source: string;
  sourceQualityFlag?: string;
  notes: string;
}

export interface GccAirportBenchmarkRecord {
  rank2023: number;
  airportCode: string;
  airportName: string;
  city: string;
  totalPassengers2023Million: number;
  source: string;
  comparabilityFlag: string;
  sourceQualityFlag: string;
  auditNote: string;
  isUaeHub: boolean;
}

export interface AuhShjRouteMarketRecord {
  airport: 'AUH' | 'SHJ';
  period: string;
  metricType:
    | 'country_of_travel'
    | 'destination_airport'
    | 'region_of_origin'
    | 'destination_route'
    | 'destination_route_note';
  name: string;
  passengers: number | null;
  source: string;
  sourceQualityFlag: string;
  comparabilityFlag: string;
  auditNote: string;
}

export interface DataAuditSummaryRecord {
  file: string;
  rows: number;
  originalColumns: number;
  duplicateCheck: string;
  issues: string;
  handlingDecision: string;
}

export interface SourceRegistryEntry {
  id: string;
  sourceName: string;
  publisher: string;
  coverageScope: string;
  yearsCovered: string;
  updateCadence: string;
  reliabilityTier:
    | 'Primary Official'
    | 'Multilateral'
    | 'Industry Association'
    | 'Secondary / Operator Release'
    | 'Placeholder Schema';
  reportingCaveats: string;
  dataStatus: DataStatus;
}

export interface ZfwRecommendationItem {
  id: string;
  title: string;
  hubScope: string;
  marketScope: string;
  retailFormat: string;
  priorityPhase:
    | 'Phase 1 · Validation'
    | 'Phase 2 · Pilot Footprint'
    | 'Phase 3 · Scale & Flagship';
  rationale: string;
  evidenceDependencies: string;
  gatingCondition: string;
  dataStatus: DataStatus;
}

export interface MethodologySection {
  id: string;
  title: string;
  summary: string;
  formulaOrRule?: string;
  points: string[];
}

export interface ZfwDatasetPayload {
  datasetMeta: DatasetMeta;
  airportProfiles: AirportProfile[];
  airportAnnualSeries: AirportAnnualRecord[];
  destinationMarkets: DestinationMarketRecord[];
  gccBenchmark2023?: GccAirportBenchmarkRecord[];
  auhShjRouteMarkets?: AuhShjRouteMarketRecord[];
  dataAuditSummary?: DataAuditSummaryRecord[];
  cleaningLogLines?: string[];
  sourcingNotesText?: string;
  sourceRegistry: SourceRegistryEntry[];
  recommendations: ZfwRecommendationItem[];
  methodologyNotes: MethodologySection[];
}

export interface AnalyticsFilter {
  airport: 'ALL' | AirportCode;
  year: 'ALL' | number;
  tier: 'ALL' | MarketTier;
  status: 'ALL' | DataStatus;
}

export interface HubSummaryMetric {
  airportCode: AirportCode;
  latestYear: number;
  latestComparableYear: number | null;
  latestPassengersMillions: number | null;
  latestDataStatus: DataStatus;
  shareOfUaeTotalPct: number | null;
  latestYoyGrowthPct: number | null;
  computedMultiYearDeltaPct: number | null;
  internationalSharePct: number | null;
  transitSharePct: number | null;
  comparabilityNote: string;
  source: string;
}

export interface MarketSummaryMetric {
  tier: MarketTier;
  year: number;
  totalPaxThousands: number | null;
  sharePct: number | null;
  avgYoyGrowthPct: number | null;
  corridorCount: number;
  missingCount: number;
}

export interface DataQualityBreakdown {
  totalRecords: number;
  demoCount: number;
  verifiedCount: number;
  estimatedCount: number;
  missingCount: number;
  completenessRatioPct: number;
  verifiedRatioPct: number;
}

export interface Baseline2019Summary {
  airportCode: AirportCode;
  baselineAvailable: boolean;
  baselineValueMillions: number | null;
  baselineStatus: DataStatus;
  note: string;
  comparisons: Array<{
    year: number;
    passengersMillions: number | null;
    deltaVs2019Pct: number | null;
    recoveryIndex2019Eq100: number | null;
    dataStatus: DataStatus;
    isComparableSingleAirport: boolean;
  }>;
}

export interface AnomalyRecord {
  airportCode: AirportCode;
  year: number;
  category: 'Statistical Anomaly' | 'Known Reporting Limitation';
  anomalyType: string;
  severity: 'High' | 'Moderate' | 'Advisory';
  metricValue: number | null;
  explanation: string;
}

export interface ExploratoryForecastResult {
  airportCode: AirportCode;
  windowLabel: string;
  defensible: boolean;
  sampleSize: number;
  rSquared: number | null;
  slopePerYearMillions: number | null;
  targetYear: number | null;
  nextYearForecastMillions: number | null;
  indicativeBandPlusMinusMillions: number | null;
  assumptionsAndLimitations: string[];
  reason: string;
}

export type ScoringCriterionKey =
  | 'scale'
  | 'recovery'
  | 'momentum'
  | 'marketDepth'
  | 'reliability';

export type ScoringWeights = Record<ScoringCriterionKey, number>;

export type MissingCriterionMode = 'penalize_zero' | 'renormalize_available';

export interface TransparentHubScore {
  airportCode: AirportCode;
  referenceYear: number;
  rank: number | null;
  compositeScore: number | null;
  rawMetrics: {
    latestVolumeMillions: number | null;
    recoveryIndex2019: number | null;
    latestValidYoYPct: number | null;
    corridorEvidenceCount: number;
    comparableObservationRatioPct: number;
  };
  componentScores: {
    scale: number | null;
    recovery: number | null;
    momentum: number | null;
    marketDepth: number | null;
    reliability: number | null;
    // Compatibility aliases for older modules
    volume: number | null;
    yoy: number | null;
    transit: number | null;
  };
  missingDimensions: string[];
  isDemoPlaceholder: boolean;
  caveat: string;
}

export interface ScenarioStrategyResult {
  id: string;
  name: string;
  objective: string;
  weights: ScoringWeights;
  rankings: Array<{
    airportCode: AirportCode;
    rank: number | null;
    score: number | null;
  }>;
  topHub: AirportCode | null;
  rationaleNote: string;
}

export interface SensitivitySweepPoint {
  weightPct: number;
  scores: Record<AirportCode, number | null>;
  ranks: Record<AirportCode, number | null>;
}

export interface SensitivityCrossoverEvent {
  weightPct: number;
  description: string;
}

export interface SensitivityAnalysisMatrix {
  criterion: ScoringCriterionKey;
  label: string;
  points: SensitivitySweepPoint[];
  crossovers: SensitivityCrossoverEvent[];
  leaderInvariantAcrossSweep: boolean;
}

export interface V2DecisionBundle {
  strictComparability: boolean;
  missingMode: MissingCriterionMode;
  criterionDefinitions: Array<{
    key: ScoringCriterionKey;
    label: string;
    formula: string;
    sourceBasis: string;
  }>;
  scoredHubs: TransparentHubScore[];
  scenarios: ScenarioStrategyResult[];
  sensitivityByCriterion: Record<ScoringCriterionKey, SensitivityAnalysisMatrix>;
  detectedAnomalies: AnomalyRecord[];
  reportingLimitations: AnomalyRecord[];
  dualWindowForecasts: ExploratoryForecastResult[];
}

export interface AggregatedMetrics {
  activeFilters: AnalyticsFilter;
  referenceYear: number;
  totalUaePassengersMillions: number | null;
  uaeYoYWeightedPct: number | null;
  leadingHub: HubSummaryMetric | null;
  hubSummaries: HubSummaryMetric[];
  marketTierBreakdown: MarketSummaryMetric[];
  hubConcentrationHHI: number | null;
  dataQuality: DataQualityBreakdown;
  baseline2019: Baseline2019Summary[];
  anomalies: AnomalyRecord[];
  exploratoryForecasts: ExploratoryForecastResult[];
  transparentScores: TransparentHubScore[];
  v2Decision?: V2DecisionBundle;
}

export interface DatasetApiResponse {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
}
