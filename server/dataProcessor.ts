import type {
  AggregatedMetrics,
  AirportAnnualRecord,
  AirportCode,
  AnalyticsFilter,
  AnomalyRecord,
  Baseline2019Summary,
  DataStatus,
  DestinationMarketRecord,
  ExploratoryForecastResult,
  HubSummaryMetric,
  MarketSummaryMetric,
  MarketTier,
  MissingCriterionMode,
  ScoringWeights,
  TransparentHubScore,
  ZfwDatasetPayload,
} from '../src/types/intelligence.ts';
import { buildV2DecisionBundle } from './v2DecisionEngine.ts';

const VALID_STATUSES: DataStatus[] = ['demo', 'verified', 'estimated', 'missing'];
const VALID_AIRPORTS: AirportCode[] = ['DXB', 'AUH', 'SHJ', 'RKT'];
const VALID_TIERS: MarketTier[] = ['GCC', 'International'];

function isFiniteOrNull(val: unknown): val is number | null {
  return val === null || (typeof val === 'number' && Number.isFinite(val));
}

function hasExplicitDerivedPassengerFigure(
  row: AirportAnnualRecord | null | undefined
): boolean {
  if (!row) return false;
  const provenance =
    `${row.auditNote ?? ''} ${row.confidenceNote ?? ''} ${row.source ?? ''}`.toLowerCase();
  return (
    provenance.includes('derived estimate') ||
    provenance.includes('derived:') ||
    provenance.includes('derived from')
  );
}

function hasDerivedOrEstimatedProxyFigure(
  row: AirportAnnualRecord | null | undefined
): boolean {
  if (!row) return false;
  if (hasExplicitDerivedPassengerFigure(row)) return true;
  const provenance =
    `${row.auditNote ?? ''} ${row.confidenceNote ?? ''} ${row.source ?? ''}`.toLowerCase();
  return (
    provenance.includes('estimated using') ||
    provenance.includes('estimated as')
  );
}

export function validateZfwDataset(payload: unknown): {
  valid: boolean;
  errors: string[];
  dataset?: ZfwDatasetPayload;
} {
  const errors: string[] = [];

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Dataset root must be a JSON object.'] };
  }

  const obj = payload as Record<string, unknown>;

  if (!obj.datasetMeta || typeof obj.datasetMeta !== 'object') {
    errors.push('Missing required object: datasetMeta.');
  } else {
    const meta = obj.datasetMeta as Record<string, unknown>;
    if (typeof meta.title !== 'string' || !meta.title.trim()) {
      errors.push('datasetMeta.title must be a non-empty string.');
    }
    if (typeof meta.isDemoMode !== 'boolean') {
      errors.push('datasetMeta.isDemoMode must be a boolean.');
    }
    if (!Array.isArray(meta.coverageYears) || meta.coverageYears.length === 0) {
      errors.push('datasetMeta.coverageYears must be a non-empty array of years.');
    }
  }

  if (!Array.isArray(obj.airportProfiles) || obj.airportProfiles.length === 0) {
    errors.push('airportProfiles must be a non-empty array.');
  }

  if (!Array.isArray(obj.airportAnnualSeries) || obj.airportAnnualSeries.length === 0) {
    errors.push('airportAnnualSeries must be a non-empty array.');
  } else {
    (obj.airportAnnualSeries as unknown[]).forEach((row, idx) => {
      if (!row || typeof row !== 'object') {
        errors.push(`airportAnnualSeries[${idx}] must be an object.`);
        return;
      }
      const r = row as Record<string, unknown>;
      if (!VALID_AIRPORTS.includes(r.airportCode as AirportCode)) {
        errors.push(`airportAnnualSeries[${idx}].airportCode must be DXB, AUH, SHJ, or RKT.`);
      }
      if (typeof r.year !== 'number' || !Number.isInteger(r.year)) {
        errors.push(`airportAnnualSeries[${idx}].year must be an integer.`);
      }
      if (!isFiniteOrNull(r.totalPassengersMillions)) {
        errors.push(`airportAnnualSeries[${idx}].totalPassengersMillions must be number or null.`);
      }
      if (!VALID_STATUSES.includes(r.dataStatus as DataStatus)) {
        errors.push(`airportAnnualSeries[${idx}].dataStatus must be demo | verified | estimated | missing.`);
      }
      if (typeof r.source !== 'string' || !r.source.trim()) {
        errors.push(`airportAnnualSeries[${idx}].source must be a non-empty provenance string.`);
      }
    });
  }

  if (!Array.isArray(obj.destinationMarkets) || obj.destinationMarkets.length === 0) {
    errors.push('destinationMarkets must be a non-empty array.');
  } else {
    (obj.destinationMarkets as unknown[]).forEach((row, idx) => {
      if (!row || typeof row !== 'object') {
        errors.push(`destinationMarkets[${idx}] must be an object.`);
        return;
      }
      const r = row as Record<string, unknown>;
      if (typeof r.countryName !== 'string' || !r.countryName.trim()) {
        errors.push(`destinationMarkets[${idx}].countryName must be a string.`);
      }
      if (!VALID_TIERS.includes(r.tier as MarketTier)) {
        errors.push(`destinationMarkets[${idx}].tier must be GCC or International.`);
      }
      if (typeof r.year !== 'number' || !Number.isInteger(r.year)) {
        errors.push(`destinationMarkets[${idx}].year must be an integer.`);
      }
      if (!isFiniteOrNull(r.totalPaxThousands)) {
        errors.push(`destinationMarkets[${idx}].totalPaxThousands must be number or null.`);
      }
      if (!VALID_STATUSES.includes(r.dataStatus as DataStatus)) {
        errors.push(`destinationMarkets[${idx}].dataStatus must be demo | verified | estimated | missing.`);
      }
    });
  }

  if (!Array.isArray(obj.sourceRegistry)) {
    errors.push('sourceRegistry must be an array.');
  }
  if (!Array.isArray(obj.recommendations)) {
    errors.push('recommendations must be an array.');
  }
  if (!Array.isArray(obj.methodologyNotes)) {
    errors.push('methodologyNotes must be an array.');
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 12) };
  }

  return {
    valid: true,
    errors: [],
    dataset: payload as ZfwDatasetPayload,
  };
}

export function computeDatasetAnalytics(
  dataset: ZfwDatasetPayload,
  rawFilter?: Partial<AnalyticsFilter>,
  v2Options?: {
    strictComparability?: boolean;
    missingMode?: MissingCriterionMode;
    weights?: ScoringWeights;
  }
): AggregatedMetrics {
  const presentHubCodes = VALID_AIRPORTS.filter((code) =>
    dataset.airportAnnualSeries.some((r) => r.airportCode === code)
  );
  const availableYears = [...new Set(dataset.airportAnnualSeries.map((r) => r.year))].sort(
    (a, b) => a - b
  );
  const defaultRefYear =
    availableYears.includes(2024)
      ? 2024
      : availableYears[availableYears.length - 1] ?? 2024;

  const activeFilters: AnalyticsFilter = {
    airport:
      rawFilter?.airport && VALID_AIRPORTS.includes(rawFilter.airport as AirportCode)
        ? (rawFilter.airport as AirportCode)
        : 'ALL',
    year:
      typeof rawFilter?.year === 'number' && availableYears.includes(rawFilter.year)
        ? rawFilter.year
        : 'ALL',
    tier:
      rawFilter?.tier && VALID_TIERS.includes(rawFilter.tier as MarketTier)
        ? (rawFilter.tier as MarketTier)
        : 'ALL',
    status:
      rawFilter?.status && VALID_STATUSES.includes(rawFilter.status as DataStatus)
        ? (rawFilter.status as DataStatus)
        : 'ALL',
  };

  const referenceYear =
    activeFilters.year === 'ALL' ? defaultRefYear : activeFilters.year;

  const strictComparability = v2Options?.strictComparability ?? true;

  const filteredAnnual = dataset.airportAnnualSeries.filter((row) => {
    if (activeFilters.airport !== 'ALL' && row.airportCode !== activeFilters.airport) {
      return false;
    }
    if (activeFilters.status !== 'ALL' && row.dataStatus !== activeFilters.status) {
      return false;
    }
    return true;
  });

  const hubCodes: AirportCode[] =
    activeFilters.airport === 'ALL' ? presentHubCodes : [activeFilters.airport];

  const refRows = hubCodes.map((code) => {
    const series = filteredAnnual
      .filter((r) => r.airportCode === code)
      .sort((a, b) => a.year - b.year);
    const refRow = series.find((r) => r.year === referenceYear) ?? null;
    const comparableRows = series.filter(
      (r) =>
        r.totalPassengersMillions !== null &&
        (!strictComparability || r.isComparableSingleAirport !== false)
    );
    const latestComparable = comparableRows[comparableRows.length - 1] ?? null;
    return { code, series, refRow, latestComparable };
  });

  const totalUaeAtRef = refRows.reduce<number | null>((acc, item) => {
    if (
      strictComparability &&
      item.refRow?.isComparableSingleAirport === false
    ) {
      return acc;
    }
    const val = item.refRow?.totalPassengersMillions ?? null;
    if (val === null) return acc;
    return (acc ?? 0) + val;
  }, null);

  const isCleanedBundle = dataset.datasetMeta.datasetId.includes('cleaned');

  let currSum = 0;
  let prevSum = 0;
  for (const item of refRows) {
    if (strictComparability && item.refRow?.isComparableSingleAirport === false) {
      continue;
    }
    const curr = item.refRow?.totalPassengersMillions ?? null;
    const prevRow = item.series.find((r) => r.year === referenceYear - 1);
    if (strictComparability && prevRow?.isComparableSingleAirport === false) {
      continue;
    }
    // Exclude backward-derived baselines (e.g. RKT 2023 = 0.52M) or intentionally suppressed cleaned YoY rows
    if (
      hasExplicitDerivedPassengerFigure(item.refRow) ||
      hasExplicitDerivedPassengerFigure(prevRow)
    ) {
      continue;
    }
    if (isCleanedBundle && item.refRow?.yoyGrowthPct === null) {
      continue;
    }
    if (
      !isCleanedBundle &&
      !dataset.datasetMeta.isDemoMode &&
      item.refRow?.yoyGrowthPct === null &&
      (item.refRow?.isEstimatedOrDerived ||
        prevRow?.isEstimatedOrDerived ||
        item.refRow?.dataStatus === 'estimated' ||
        prevRow?.dataStatus === 'estimated')
    ) {
      continue;
    }
    const prev = prevRow?.totalPassengersMillions ?? null;
    if (curr !== null && prev !== null && prev > 0) {
      currSum += curr;
      prevSum += prev;
    }
  }
  const uaeYoYWeightedPct =
    prevSum > 0 ? Number((((currSum - prevSum) / prevSum) * 100).toFixed(1)) : null;

  const hubSummaries: HubSummaryMetric[] = refRows.map(
    ({ code, series, refRow, latestComparable }) => {
      const val =
        strictComparability && refRow?.isComparableSingleAirport === false
          ? null
          : refRow?.totalPassengersMillions ?? null;
      const prevRow = series.find((r) => r.year === referenceYear - 1);
      const earliestWithData = series.find(
        (r) =>
          r.totalPassengersMillions !== null &&
          (!strictComparability || r.isComparableSingleAirport !== false)
      );

      const prevIsDerived = hasExplicitDerivedPassengerFigure(prevRow);
      const currIsDerived = hasExplicitDerivedPassengerFigure(refRow);

      let yoy: number | null =
        strictComparability && refRow?.isComparableSingleAirport === false
          ? null
          : refRow?.yoyGrowthPct ?? null;

      if (
        (strictComparability && prevRow?.isComparableSingleAirport === false) ||
        prevIsDerived ||
        currIsDerived
      ) {
        yoy = null;
      }

      // Only compute fallback YoY when NOT using the pre-audited cleaned bundle
      // (which intentionally leaves derived/invalid yoy_change_pct null) and when
      // neither current nor prior year is derived, estimated, or non-comparable.
      if (
        yoy === null &&
        !isCleanedBundle &&
        val !== null &&
        refRow &&
        prevRow?.totalPassengersMillions !== null &&
        prevRow?.totalPassengersMillions !== undefined &&
        prevRow.totalPassengersMillions > 0 &&
        (!strictComparability || prevRow.isComparableSingleAirport !== false) &&
        !hasDerivedOrEstimatedProxyFigure(refRow) &&
        !hasDerivedOrEstimatedProxyFigure(prevRow) &&
        !refRow.isEstimatedOrDerived &&
        !prevRow.isEstimatedOrDerived &&
        refRow.dataStatus !== 'estimated' &&
        prevRow.dataStatus !== 'estimated'
      ) {
        yoy = Number(
          (((val - prevRow.totalPassengersMillions) / prevRow.totalPassengersMillions) * 100).toFixed(1)
        );
      }

      let multiYearDelta: number | null = null;
      if (
        val !== null &&
        earliestWithData &&
        earliestWithData.year < referenceYear &&
        earliestWithData.totalPassengersMillions !== null &&
        earliestWithData.totalPassengersMillions > 0
      ) {
        multiYearDelta = Number(
          (
            ((val - earliestWithData.totalPassengersMillions) /
              earliestWithData.totalPassengersMillions) *
            100
          ).toFixed(1)
        );
      }

      const sharePct =
        val !== null && totalUaeAtRef !== null && totalUaeAtRef > 0
          ? Number(((val / totalUaeAtRef) * 100).toFixed(1))
          : null;

      const compNote =
        refRow?.isComparableSingleAirport === false
          ? refRow.comparabilityFlag || 'Excluded (emirate-wide scope break)'
          : yoy === null && prevRow && prevIsDerived
            ? `YoY unavailable (${prevRow.year} baseline is backward-derived); ${
                refRow?.sourceQualityFlag || 'review primary source'
              }.`
            : refRow === null && latestComparable
              ? `No ${referenceYear} row; latest comparable ${latestComparable.year} (${latestComparable.totalPassengersMillions}M)`
              : refRow?.confidenceNote || 'Comparable single-airport total';

      return {
        airportCode: code,
        latestYear: referenceYear,
        latestComparableYear: latestComparable?.year ?? null,
        latestPassengersMillions: val,
        latestDataStatus: refRow?.dataStatus ?? 'missing',
        shareOfUaeTotalPct: sharePct,
        latestYoyGrowthPct: yoy,
        computedMultiYearDeltaPct: multiYearDelta,
        internationalSharePct: refRow?.internationalSharePct ?? null,
        transitSharePct: refRow?.transitSharePct ?? null,
        comparabilityNote: compNote,
        source: refRow?.source ?? 'MISSING — No record for selected year',
      };
    }
  );

  let hubConcentrationHHI: number | null = null;
  if (activeFilters.airport === 'ALL') {
    const shares = hubSummaries
      .map((h) => h.shareOfUaeTotalPct)
      .filter((s): s is number => s !== null);
    if (shares.length >= 2) {
      hubConcentrationHHI = Math.round(
        shares.reduce((sum, share) => sum + share * share, 0)
      );
    }
  }

  const leadingHub =
    [...hubSummaries]
      .filter((h) => h.latestPassengersMillions !== null)
      .sort(
        (a, b) =>
          (b.latestPassengersMillions ?? -1) - (a.latestPassengersMillions ?? -1)
      )[0] ?? null;

  const marketYears = [...new Set(dataset.destinationMarkets.map((m) => m.year))].sort(
    (a, b) => b - a
  );
  const marketYear = marketYears.includes(referenceYear)
    ? referenceYear
    : marketYears[0] ?? referenceYear;

  const marketsAtYear = dataset.destinationMarkets.filter((m) => {
    if (m.year !== marketYear) return false;
    if (activeFilters.tier !== 'ALL' && m.tier !== activeFilters.tier) return false;
    if (activeFilters.status !== 'ALL' && m.dataStatus !== activeFilters.status) return false;
    return true;
  });

  const getAirportCorridorPax = (m: DestinationMarketRecord): number | null => {
    if (activeFilters.airport === 'DXB') return m.dxbPaxThousands;
    if (activeFilters.airport === 'AUH') return m.auhPaxThousands;
    if (activeFilters.airport === 'SHJ') return m.shjPaxThousands;
    if (activeFilters.airport === 'RKT') return m.rktPaxThousands ?? null;
    return m.totalPaxThousands;
  };

  const grandMarketTotal = marketsAtYear.reduce<number>((sum, m) => {
    const pax = getAirportCorridorPax(m);
    return pax !== null ? sum + pax : sum;
  }, 0);

  const marketTierBreakdown: MarketSummaryMetric[] = (['GCC', 'International'] as MarketTier[]).map(
    (tier) => {
      const subset = marketsAtYear.filter((m) => m.tier === tier);
      const validValues = subset
        .map((m) => getAirportCorridorPax(m))
        .filter((v): v is number => v !== null);
      const totalPax =
        validValues.length > 0
          ? Number(validValues.reduce((a, b) => a + b, 0).toFixed(1))
          : null;
      const yoyVals = subset
        .map((m) => m.yoyGrowthPct)
        .filter((v): v is number => v !== null);
      const avgYoy =
        yoyVals.length > 0
          ? Number((yoyVals.reduce((a, b) => a + b, 0) / yoyVals.length).toFixed(1))
          : null;
      const missingCount = subset.filter(
        (m) => m.dataStatus === 'missing' || getAirportCorridorPax(m) === null
      ).length;

      return {
        tier,
        year: marketYear,
        totalPaxThousands: totalPax,
        sharePct:
          totalPax !== null && grandMarketTotal > 0
            ? Number(((totalPax / grandMarketTotal) * 100).toFixed(1))
            : null,
        avgYoyGrowthPct: avgYoy,
        corridorCount: subset.length,
        missingCount,
      };
    }
  );

  const allRecords: Array<{ dataStatus: DataStatus }> = [
    ...dataset.airportAnnualSeries,
    ...dataset.destinationMarkets,
    ...(dataset.auhShjRouteMarkets ?? []).map((r) => ({
      dataStatus: (r.passengers === null ? 'missing' : 'verified') as DataStatus,
    })),
  ];
  const totalRecords = allRecords.length;
  const demoCount = allRecords.filter((r) => r.dataStatus === 'demo').length;
  const verifiedCount = allRecords.filter((r) => r.dataStatus === 'verified').length;
  const estimatedCount = allRecords.filter((r) => r.dataStatus === 'estimated').length;
  const missingCount = allRecords.filter((r) => r.dataStatus === 'missing').length;

  const populatedCount = totalRecords - missingCount;
  const completenessRatioPct =
    totalRecords > 0 ? Number(((populatedCount / totalRecords) * 100).toFixed(1)) : 0;
  const verifiedRatioPct =
    totalRecords > 0 ? Number(((verifiedCount / totalRecords) * 100).toFixed(1)) : 0;

  const baseline2019: Baseline2019Summary[] = presentHubCodes.map((code) => {
    const series = dataset.airportAnnualSeries
      .filter((r) => r.airportCode === code)
      .sort((a, b) => a.year - b.year);
    const row2019 = series.find((r) => r.year === 2019);
    const val2019 = row2019?.totalPassengersMillions ?? null;

    if (val2019 === null || val2019 <= 0) {
      return {
        airportCode: code,
        baselineAvailable: false,
        baselineValueMillions: null,
        baselineStatus: row2019?.dataStatus ?? 'missing',
        note:
          '2019 pre-pandemic baseline is absent in the integrated dataset; recovery index cannot be calculated.',
        comparisons: [],
      };
    }

    return {
      airportCode: code,
      baselineAvailable: true,
      baselineValueMillions: val2019,
      baselineStatus: row2019?.dataStatus ?? 'verified',
      note:
        row2019?.dataStatus === 'estimated'
          ? 'Indexed against estimated 2019 baseline (2x arrivals proxy = 21.2M); interpret with caution.'
          : 'Indexed against reported 2019 baseline (2019 = 100.0).',
      comparisons: series.map((r) => ({
        year: r.year,
        passengersMillions: r.totalPassengersMillions,
        deltaVs2019Pct:
          r.totalPassengersMillions !== null
            ? Number((((r.totalPassengersMillions - val2019) / val2019) * 100).toFixed(2))
            : null,
        recoveryIndex2019Eq100:
          r.totalPassengersMillions !== null
            ? Number(((r.totalPassengersMillions / val2019) * 100).toFixed(1))
            : null,
        dataStatus: r.dataStatus,
        isComparableSingleAirport: r.isComparableSingleAirport !== false,
      })),
    };
  });

  const v2Decision = buildV2DecisionBundle(dataset, v2Options);
  const anomalies: AnomalyRecord[] = [
    ...v2Decision.detectedAnomalies,
    ...v2Decision.reportingLimitations,
  ];
  const exploratoryForecasts: ExploratoryForecastResult[] =
    v2Decision.dualWindowForecasts.filter((f) =>
      f.windowLabel.startsWith('Full Comparable')
    );
  const transparentScores: TransparentHubScore[] = v2Decision.scoredHubs;

  return {
    activeFilters,
    referenceYear,
    totalUaePassengersMillions:
      totalUaeAtRef !== null ? Number(totalUaeAtRef.toFixed(1)) : null,
    uaeYoYWeightedPct,
    leadingHub,
    hubSummaries,
    marketTierBreakdown,
    hubConcentrationHHI,
    dataQuality: {
      totalRecords,
      demoCount,
      verifiedCount,
      estimatedCount,
      missingCount,
      completenessRatioPct,
      verifiedRatioPct,
    },
    baseline2019,
    anomalies,
    exploratoryForecasts,
    transparentScores,
    v2Decision,
  };
}

export function buildGroundedContextSummary(
  dataset: ZfwDatasetPayload,
  analytics: AggregatedMetrics
): string {
  const hubLines = analytics.hubSummaries
    .map(
      (h) =>
        `- ${h.airportCode} (${h.latestYear}): ${
          h.latestPassengersMillions !== null ? `${h.latestPassengersMillions}M pax` : 'MISSING/EXCLUDED'
        }, Share: ${h.shareOfUaeTotalPct ?? 'N/A'}%, YoY: ${
          h.latestYoyGrowthPct !== null ? `${h.latestYoyGrowthPct}%` : 'N/A'
        }, Note: ${h.comparabilityNote}, Status: ${h.latestDataStatus.toUpperCase()}`
    )
    .join('\n');

  const topMarkets = [...dataset.destinationMarkets]
    .filter((m) => m.year === (analytics.marketTierBreakdown[0]?.year ?? 2023))
    .slice(0, 12)
    .map(
      (m) =>
        `- ${m.countryName} [${m.tier}]: ${
          m.totalPaxThousands !== null ? `${(m.totalPaxThousands / 1000).toFixed(2)}M pax` : 'NULL'
        }, YoY: ${m.yoyGrowthPct !== null ? `${m.yoyGrowthPct}%` : 'N/A'}, Status=${m.dataStatus.toUpperCase()}`
    )
    .join('\n');

  const scores = (analytics.v2Decision?.scoredHubs ?? analytics.transparentScores)
    .map((s) => `- Rank #${s.rank ?? '-'}: ${s.airportCode} (${s.compositeScore ?? 'N/A'}) — ${s.caveat}`)
    .join('\n');

  return `
ACTIVE DATASET: ${dataset.datasetMeta.title}
IS DEMO MODE: ${dataset.datasetMeta.isDemoMode ? 'YES (DEMO PLACEHOLDER DATA)' : 'NO (INTEGRATED CLEANED CSV DATASET)'}
REFERENCE YEAR: ${analytics.referenceYear}
DATA COMPLETENESS: ${analytics.dataQuality.completenessRatioPct}% populated (${analytics.dataQuality.verifiedCount} verified, ${analytics.dataQuality.estimatedCount} estimated/scope-flagged, ${analytics.dataQuality.missingCount} missing)
UAE HUB SUMMARY:
${hubLines}

V2 MULTI-CRITERIA SCORING RANKING:
${scores}

DXB SELECTED CORRIDORS (${analytics.marketTierBreakdown[0]?.year ?? 2023}):
${topMarkets}
`.trim();
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseOptionalNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '').replace(/%/g, '');
  if (!cleaned || ['na', 'n/a', 'null', 'none', 'missing', '-'].includes(cleaned.toLowerCase())) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseUploadedCsvBatch(
  files: Array<{ name: string; content: string }>,
  baseDataset: ZfwDatasetPayload
): { valid: boolean; errors: string[]; dataset?: ZfwDatasetPayload } {
  if (!Array.isArray(files) || files.length === 0 || files.length > 6) {
    return { valid: false, errors: ['Provide between 1 and 6 CSV files.'] };
  }

  const annualSeries: AirportAnnualRecord[] = [];
  const marketRecords: DestinationMarketRecord[] = [];
  const sourceRegistry: ZfwDatasetPayload['sourceRegistry'] = [];
  const yearsSet = new Set<number>();

  for (const file of files) {
    const rawLines = file.content
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    if (rawLines.length < 2) {
      return {
        valid: false,
        errors: [`CSV file "${file.name}" has no data rows.`],
      };
    }

    const headers = parseCsvLine(rawLines[0]).map((h) => h.toLowerCase().trim());
    const upperName = file.name.toUpperCase();
    const inferredHub = VALID_AIRPORTS.find((code) => upperName.includes(code));

    sourceRegistry.push({
      id: `csv-${file.name.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`,
      sourceName: file.name,
      publisher: 'Uploaded ZFW CSV Source',
      coverageScope: `Columns: ${headers.join(', ')}`,
      yearsCovered: 'Derived from CSV rows',
      updateCadence: 'Uploaded Snapshot',
      reliabilityTier: 'Primary Official',
      reportingCaveats: 'Original CSV preserved; null/missing cells retained without interpolation.',
      dataStatus: 'verified',
    });

    for (let i = 1; i < rawLines.length; i++) {
      const cols = parseCsvLine(rawLines[i]);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = cols[idx] ?? '';
      });

      const yrRaw = row['year'] || row['yr'];
      const yr = yrRaw ? Number(yrRaw) : NaN;
      if (!Number.isInteger(yr)) continue;
      yearsSet.add(yr);

      const country =
        row['country'] || row['countryname'] || row['destination'] || row['market'];
      if (country && country.trim()) {
        const paxRawM = parseOptionalNumber(row['passengers_million']);
        const paxK =
          paxRawM !== null
            ? Number((paxRawM * 1000).toFixed(1))
            : parseOptionalNumber(
                row['totalpaxthousands'] ||
                  row['pax_thousands'] ||
                  row['passengers_thousands'] ||
                  row['passengers']
              );
        marketRecords.push({
          countryCode: country.trim().slice(0, 3).toUpperCase(),
          countryName: country.trim(),
          region: (row['region'] || 'Unspecified').trim(),
          tier:
            country.trim().toLowerCase() === 'saudi arabia' ||
            (row['tier'] || '').trim().toUpperCase() === 'GCC'
              ? 'GCC'
              : 'International',
          year: yr,
          rank: parseOptionalNumber(row['rank']),
          totalPaxThousands: paxK,
          yoyGrowthPct: parseOptionalNumber(row['yoy_pct'] || row['yoygrowthpct']),
          dxbPaxThousands: upperName.includes('DXB') ? paxK : parseOptionalNumber(row['dxb']),
          auhPaxThousands: parseOptionalNumber(row['auh']),
          shjPaxThousands: parseOptionalNumber(row['shj']),
          dataStatus: paxK === null ? 'missing' : 'verified',
          source: row['source'] || file.name,
          notes: row['audit_note'] || 'Ingested from uploaded CSV without synthetic interpolation.',
        });
      } else {
        const rawAirportField = (
          row['airportcode'] ||
          row['airport'] ||
          row['hub'] ||
          inferredHub ||
          ''
        ).toUpperCase();
        const matchedCode = VALID_AIRPORTS.find((c) => rawAirportField.includes(c));
        if (!matchedCode) continue;

        let paxM = parseOptionalNumber(
          row['total_passengers_million'] ||
            row['totalpassengersmillions'] ||
            row['passengers_millions'] ||
            row['pax_m'] ||
            row['passengers']
        );
        if (paxM !== null && paxM > 5000) {
          paxM = Number((paxM / 1_000_000).toFixed(3));
        }

        const compFlag = row['comparability_flag'] || '';
        const qFlag = row['source_quality_flag'] || '';
        const auditNote = row['audit_note'] || '';
        const isNonComp = compFlag.toUpperCase().startsWith('NOT DIRECTLY COMPARABLE');
        const isEst =
          qFlag.toLowerCase().includes('estimated') ||
          qFlag.toLowerCase().includes('derived') ||
          auditNote.toLowerCase().includes('estimated') ||
          auditNote.toLowerCase().includes('derived');

        annualSeries.push({
          airportCode: matchedCode,
          year: yr,
          totalPassengersMillions: paxM,
          internationalSharePct: parseOptionalNumber(
            row['internationalsharepct'] || row['intl_pct']
          ),
          transitSharePct: parseOptionalNumber(
            row['transitsharepct'] || row['transit_pct']
          ),
          yoyGrowthPct: parseOptionalNumber(
            row['yoy_change_pct'] || row['yoygrowthpct'] || row['yoy_pct']
          ),
          dataStatus: paxM === null ? 'missing' : isEst || isNonComp ? 'estimated' : 'verified',
          source: row['source'] || file.name,
          confidenceNote: auditNote || 'Ingested from uploaded CSV; null values preserved.',
          sourceQualityFlag: qFlag,
          comparabilityFlag: compFlag,
          auditNote,
          isComparableSingleAirport: !isNonComp,
          isEstimatedOrDerived: isEst,
        });
      }
    }
  }

  if (annualSeries.length === 0 && marketRecords.length === 0) {
    return {
      valid: false,
      errors: [
        'No recognizable airport or corridor rows found. Ensure CSV headers include "year" and "total_passengers_million" / "passengers" or "country".',
      ],
    };
  }

  const nextDataset: ZfwDatasetPayload = {
    ...baseDataset,
    datasetMeta: {
      datasetId: `zfw-csv-upload-${Date.now()}`,
      title: `Uploaded CSV Dataset (${files.map((f) => f.name).join(', ')})`,
      isDemoMode: false,
      preparedBy: 'User CSV Ingestion Pipeline',
      schemaVersion: '2.0.0',
      lastUpdated: new Date().toISOString().slice(0, 10),
      coverageYears: [...yearsSet].sort((a, b) => a - b),
      disclaimer:
        'Computed directly from user-uploaded CSV files. Missing values remain null without synthetic interpolation.',
    },
    airportAnnualSeries:
      annualSeries.length > 0 ? annualSeries : baseDataset.airportAnnualSeries,
    destinationMarkets:
      marketRecords.length > 0 ? marketRecords : baseDataset.destinationMarkets,
    sourceRegistry,
  };

  return { valid: true, errors: [], dataset: nextDataset };
}
