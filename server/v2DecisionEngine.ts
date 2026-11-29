import type {
  AirportAnnualRecord,
  AirportCode,
  AnomalyRecord,
  ExploratoryForecastResult,
  MissingCriterionMode,
  ScenarioStrategyResult,
  ScoringCriterionKey,
  ScoringWeights,
  SensitivityAnalysisMatrix,
  SensitivityCrossoverEvent,
  SensitivitySweepPoint,
  TransparentHubScore,
  V2DecisionBundle,
  ZfwDatasetPayload,
} from '../src/types/intelligence.ts';

const ALL_HUBS: AirportCode[] = ['DXB', 'AUH', 'SHJ', 'RKT'];

export const DEFAULT_V2_WEIGHTS: ScoringWeights = {
  scale: 30,
  recovery: 20,
  momentum: 15,
  marketDepth: 20,
  reliability: 15,
};

export const CRITERION_DEFINITIONS: V2DecisionBundle['criterionDefinitions'] = [
  {
    key: 'scale',
    label: 'Passenger Scale (Millions)',
    formula: 'Norm_scale(i) = (Pax_latest(i) / max(Pax_latest)) × 100',
    sourceBasis: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED',
  },
  {
    key: 'recovery',
    label: 'Post-2019 Recovery Index',
    formula: 'Norm_rec(i) = (Index_2019(i) / max(Index_2019)) × 100, where Index_2019 = (Pax_latest / Pax_2019) × 100',
    sourceBasis: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED (2019 baseline)',
  },
  {
    key: 'momentum',
    label: 'Post-Recovery Valid YoY %',
    formula: 'Norm_yoy(i) = (max(0, LatestValidYoY_>=2023(i)) / max_valid_yoy) × 100',
    sourceBasis: 'Valid consecutive single-airport YoY excluding low-base 2022 & AUH 2023 scope break',
  },
  {
    key: 'marketDepth',
    label: 'Market & Route Evidence Depth',
    formula: 'Norm_mkt(i) = 0.6 × (DisclosedRecords(i) / max_records × 100) + 0.4 × TierCoveragePct(i)',
    sourceBasis: 'DXB_Top_Destination_Countries_CLEANED & AUH_SHJ_Top_Routes_and_Markets_CLEANED',
  },
  {
    key: 'reliability',
    label: 'Source & Audit Reliability',
    formula: 'Norm_rel(i) = 0.6 × (ComparableNonDerivedRows / HubRows × 100) + 0.4 × (ObservedYears_2019_2024 / 6 × 100)',
    sourceBasis: 'CLEANING_LOG & DATA_AUDIT_SUMMARY flags',
  },
];

export const SCENARIO_DEFINITIONS: Array<{
  id: string;
  name: string;
  objective: string;
  weights: ScoringWeights;
  rationaleNote: string;
}> = [
  {
    id: 'flagship-scale',
    name: 'Scenario A · Flagship Luxury Scale',
    objective: 'Maximise verified international footfall and documented Tier-1 feeder markets for a flagship maison.',
    weights: { scale: 40, recovery: 10, momentum: 10, marketDepth: 25, reliability: 15 },
    rationaleNote: 'Prioritises absolute traffic volume (40%) and corridor depth (25%).',
  },
  {
    id: 'balanced-recovery',
    name: 'Scenario B · Balanced Recovery & Growth',
    objective: 'Balance hub scale against structural post-pandemic expansion above 2019 levels.',
    weights: { scale: 25, recovery: 25, momentum: 25, marketDepth: 15, reliability: 10 },
    rationaleNote: 'Rewards strong 2019 recovery and valid 2023–2024 YoY gains alongside scale.',
  },
  {
    id: 'audit-first',
    name: 'Scenario C · Audit-Grade Low Risk',
    objective: 'Minimise reliance on derived estimates, scope breaks, or partial corridor snapshots.',
    weights: { scale: 20, recovery: 15, momentum: 10, marketDepth: 20, reliability: 35 },
    rationaleNote: 'Places heaviest governance weight (35%) on clean single-airport verified series.',
  },
  {
    id: 'challenger-growth',
    name: 'Scenario D · Challenger Velocity Tilt',
    objective: 'Stress-test challenger hubs showing rapid recovery momentum over legacy throughput.',
    weights: { scale: 10, recovery: 30, momentum: 35, marketDepth: 15, reliability: 10 },
    rationaleNote: 'Tests whether growth momentum (35%) and 2019 recovery (30%) disrupt established ranking.',
  },
];

function extractRawHubMetrics(
  dataset: ZfwDatasetPayload,
  strictComparability: boolean
): Record<
  AirportCode,
  {
    refYear: number;
    latestVol: number | null;
    recoveryIdx: number | null;
    validPostRecoveryYoY: number | null;
    corridorCount: number;
    tierCoveragePct: number;
    comparableRatioPct: number;
    missingDims: ScoringCriterionKey[];
  }
> {
  const out = {} as ReturnType<typeof extractRawHubMetrics>;

  for (const code of ALL_HUBS) {
    const allHubRows = dataset.airportAnnualSeries
      .filter((r) => r.airportCode === code)
      .sort((a, b) => a.year - b.year);

    const eligibleRows = allHubRows.filter((r) => {
      if (r.totalPassengersMillions === null) return false;
      if (strictComparability && r.isComparableSingleAirport === false) return false;
      return true;
    });

    const latestRec = eligibleRows[eligibleRows.length - 1] ?? null;
    const latestVol = latestRec?.totalPassengersMillions ?? null;
    const refYear = latestRec?.year ?? 2024;

    const row2019 = allHubRows.find((r) => r.year === 2019 && r.totalPassengersMillions !== null);
    const recoveryIdx =
      latestVol !== null && row2019?.totalPassengersMillions
        ? Number(((latestVol / row2019.totalPassengersMillions) * 100).toFixed(1))
        : null;

    // Steady-state post-recovery YoY (2023+ comparable non-derived consecutive YoY)
    const steadyYoYRow = [...eligibleRows]
      .reverse()
      .find(
        (r) =>
          r.year >= 2023 &&
          r.yoyGrowthPct !== null &&
          (!strictComparability || !r.isEstimatedOrDerived)
      );
    const validPostRecoveryYoY = steadyYoYRow?.yoyGrowthPct ?? null;

    // Corridor evidence records strictly attributable to this hub
    let corridorCount = 0;
    let hasGcc = false;
    let hasIntl = false;
    if (code === 'DXB') {
      const latestDxbYear = Math.max(
        0,
        ...dataset.destinationMarkets.filter((m) => m.dxbPaxThousands !== null).map((m) => m.year)
      );
      const latestDxbMarkets = dataset.destinationMarkets.filter(
        (m) => m.year === latestDxbYear && m.dxbPaxThousands !== null
      );
      corridorCount = latestDxbMarkets.length;
      hasGcc = latestDxbMarkets.some((m) => m.tier === 'GCC');
      hasIntl = latestDxbMarkets.some((m) => m.tier === 'International');
    } else if (code === 'AUH' || code === 'SHJ') {
      const routeRows = (dataset.auhShjRouteMarkets ?? []).filter(
        (r) => r.airport === code && r.passengers !== null
      );
      corridorCount = routeRows.length;
      if (code === 'AUH') {
        hasGcc = routeRows.some(
          (r) => r.name.toLowerCase().includes('saudi') || r.name.toUpperCase() === 'GCC'
        );
        hasIntl = routeRows.some(
          (r) => !r.name.toLowerCase().includes('saudi') && r.name.toUpperCase() !== 'GCC'
        );
      } else {
        hasGcc = routeRows.some((r) => r.name.toLowerCase().includes('doha'));
        hasIntl = false; // Remaining 4 international/regional routes lack disclosed counts
      }
    }
    const tierCoveragePct = (hasGcc ? 50 : 0) + (hasIntl ? 50 : 0);

    const nonDerivedComparable = allHubRows.filter(
      (r) =>
        r.totalPassengersMillions !== null &&
        r.isComparableSingleAirport !== false &&
        !r.isEstimatedOrDerived
    ).length;
    const recentYearsObserved = [2019, 2020, 2021, 2022, 2023, 2024].filter((yr) =>
      allHubRows.some((r) => r.year === yr && r.totalPassengersMillions !== null)
    ).length;

    const reliabilityRaw =
      allHubRows.length > 0
        ? Number(
            (
              (nonDerivedComparable / allHubRows.length) * 60 +
              (recentYearsObserved / 6) * 40
            ).toFixed(1)
          )
        : 0;

    const missingDims: ScoringCriterionKey[] = [];
    if (latestVol === null) missingDims.push('scale');
    if (recoveryIdx === null) missingDims.push('recovery');
    if (validPostRecoveryYoY === null) missingDims.push('momentum');

    out[code] = {
      refYear,
      latestVol,
      recoveryIdx,
      validPostRecoveryYoY,
      corridorCount,
      tierCoveragePct,
      comparableRatioPct: reliabilityRaw,
      missingDims,
    };
  }

  return out;
}

export function scoreHubsWithWeights(
  dataset: ZfwDatasetPayload,
  weights: ScoringWeights,
  strictComparability: boolean,
  missingMode: MissingCriterionMode
): TransparentHubScore[] {
  const raw = extractRawHubMetrics(dataset, strictComparability);

  const maxVol = Math.max(
    0,
    ...ALL_HUBS.map((c) => raw[c].latestVol ?? 0)
  );
  const maxRec = Math.max(
    0,
    ...ALL_HUBS.map((c) => raw[c].recoveryIdx ?? 0)
  );
  const maxYoy = Math.max(
    0,
    ...ALL_HUBS.map((c) => Math.max(0, raw[c].validPostRecoveryYoY ?? 0))
  );
  const maxCorridors = Math.max(
    1,
    ...ALL_HUBS.map((c) => raw[c].corridorCount)
  );

  const totalW =
    weights.scale +
    weights.recovery +
    weights.momentum +
    weights.marketDepth +
    weights.reliability;
  const safeTotalW = totalW > 0 ? totalW : 1;

  const scores: TransparentHubScore[] = ALL_HUBS.map((code) => {
    const r = raw[code];
    const scaleNorm =
      r.latestVol !== null && maxVol > 0 ? (r.latestVol / maxVol) * 100 : null;
    const recNorm =
      r.recoveryIdx !== null && maxRec > 0 ? (r.recoveryIdx / maxRec) * 100 : null;
    const momNorm =
      r.validPostRecoveryYoY !== null && maxYoy > 0
        ? (Math.max(0, r.validPostRecoveryYoY) / maxYoy) * 100
        : null;
    const mktNorm = Number(
      ((r.corridorCount / maxCorridors) * 60 + r.tierCoveragePct * 0.4).toFixed(1)
    );
    const relNorm = r.comparableRatioPct;

    const critValues: Record<ScoringCriterionKey, number | null> = {
      scale: scaleNorm !== null ? Number(scaleNorm.toFixed(1)) : null,
      recovery: recNorm !== null ? Number(recNorm.toFixed(1)) : null,
      momentum: momNorm !== null ? Number(momNorm.toFixed(1)) : null,
      marketDepth: mktNorm,
      reliability: relNorm,
    };

    let composite: number | null = null;
    if (missingMode === 'penalize_zero') {
      const sumWeighted =
        (critValues.scale ?? 0) * (weights.scale / safeTotalW) +
        (critValues.recovery ?? 0) * (weights.recovery / safeTotalW) +
        (critValues.momentum ?? 0) * (weights.momentum / safeTotalW) +
        (critValues.marketDepth ?? 0) * (weights.marketDepth / safeTotalW) +
        (critValues.reliability ?? 0) * (weights.reliability / safeTotalW);
      composite = Number(sumWeighted.toFixed(1));
    } else {
      let availW = 0;
      let weighted = 0;
      (Object.keys(critValues) as ScoringCriterionKey[]).forEach((k) => {
        const val = critValues[k];
        if (val !== null) {
          availW += weights[k];
          weighted += val * weights[k];
        }
      });
      composite = availW > 0 ? Number((weighted / availW).toFixed(1)) : null;
    }

    const caveatParts: string[] = [];
    if (dataset.datasetMeta.isDemoMode) {
      caveatParts.push('DEMO DATA placeholder only.');
    }
    if (r.missingDims.length > 0) {
      caveatParts.push(
        `Unavailable comparable fields (${r.missingDims.join(', ')}) ${
          missingMode === 'penalize_zero' ? 'scored 0' : 'excluded via proportional reweighting'
        }.`
      );
    }
    if (code === 'AUH' && strictComparability) {
      caveatParts.push('2023 (22.4M incl. Al Ain) excluded; 2022 standalone 15.54M used.');
    } else if (code === 'AUH') {
      caveatParts.push('Uses emirate-wide 2023 (22.4M incl. Al Ain) exploratory input.');
    }
    if (code === 'RKT') {
      caveatParts.push('2022–2023 derived; 2019 baseline & corridor files absent.');
    }
    if (caveatParts.length === 0) {
      caveatParts.push('All comparable dimensions computed from verified single-airport rows.');
    }

    return {
      airportCode: code,
      referenceYear: r.refYear,
      rank: null,
      compositeScore: composite,
      rawMetrics: {
        latestVolumeMillions: r.latestVol,
        recoveryIndex2019: r.recoveryIdx,
        latestValidYoYPct: r.validPostRecoveryYoY,
        corridorEvidenceCount: r.corridorCount,
        comparableObservationRatioPct: r.comparableRatioPct,
      },
      componentScores: {
        ...critValues,
        volume: critValues.scale,
        yoy: critValues.momentum,
        transit: critValues.marketDepth,
      },
      missingDimensions: r.missingDims,
      isDemoPlaceholder: dataset.datasetMeta.isDemoMode,
      caveat: caveatParts.join(' '),
    };
  });

  // Assign dynamic ordinal ranks
  const sorted = [...scores].sort(
    (a, b) => (b.compositeScore ?? -1) - (a.compositeScore ?? -1)
  );
  sorted.forEach((s, idx) => {
    s.rank = s.compositeScore !== null ? idx + 1 : null;
  });

  return sorted;
}

function buildSensitivityMatrix(
  dataset: ZfwDatasetPayload,
  baseWeights: ScoringWeights,
  criterion: ScoringCriterionKey,
  label: string,
  strictComparability: boolean,
  missingMode: MissingCriterionMode
): SensitivityAnalysisMatrix {
  const points: SensitivitySweepPoint[] = [];
  const otherKeys = (Object.keys(baseWeights) as ScoringCriterionKey[]).filter(
    (k) => k !== criterion
  );
  const otherBaseSum = otherKeys.reduce((acc, k) => acc + baseWeights[k], 0);

  for (let w = 0; w <= 100; w += 5) {
    const remaining = 100 - w;
    const sweepWeights: ScoringWeights = { ...baseWeights, [criterion]: w };
    otherKeys.forEach((k) => {
      sweepWeights[k] =
        otherBaseSum > 0
          ? (baseWeights[k] / otherBaseSum) * remaining
          : remaining / otherKeys.length;
    });

    const scored = scoreHubsWithWeights(
      dataset,
      sweepWeights,
      strictComparability,
      missingMode
    );
    const scoresMap = {} as Record<AirportCode, number | null>;
    const ranksMap = {} as Record<AirportCode, number | null>;
    scored.forEach((s) => {
      scoresMap[s.airportCode] = s.compositeScore;
      ranksMap[s.airportCode] = s.rank;
    });
    points.push({ weightPct: w, scores: scoresMap, ranks: ranksMap });
  }

  const crossovers: SensitivityCrossoverEvent[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const orderPrev = ALL_HUBS.slice()
      .sort((a, b) => (prev.ranks[a] ?? 9) - (prev.ranks[b] ?? 9))
      .join(' > ');
    const orderCurr = ALL_HUBS.slice()
      .sort((a, b) => (curr.ranks[a] ?? 9) - (curr.ranks[b] ?? 9))
      .join(' > ');
    if (orderPrev !== orderCurr) {
      crossovers.push({
        weightPct: curr.weightPct,
        description: `At ${curr.weightPct}% weight, ranking shifts from [${orderPrev}] to [${orderCurr}].`,
      });
    }
  }

  const topLeaders = new Set(
    points.map((p) => ALL_HUBS.find((h) => p.ranks[h] === 1) ?? 'NONE')
  );

  return {
    criterion,
    label,
    points,
    crossovers,
    leaderInvariantAcrossSweep: topLeaders.size === 1,
  };
}

function runOlsWindow(
  code: AirportCode,
  windowLabel: string,
  points: AirportAnnualRecord[],
  isDemoMode: boolean,
  extraCaution?: string
): ExploratoryForecastResult {
  if (isDemoMode) {
    return {
      airportCode: code,
      windowLabel,
      defensible: false,
      sampleSize: points.length,
      rSquared: null,
      slopePerYearMillions: null,
      targetYear: null,
      nextYearForecastMillions: null,
      indicativeBandPlusMinusMillions: null,
      assumptionsAndLimitations: ['Dataset is in DEMO DATA mode.'],
      reason: 'Suppressed: DEMO DATA placeholder mode blocks all projections.',
    };
  }

  if (points.length < 4) {
    return {
      airportCode: code,
      windowLabel,
      defensible: false,
      sampleSize: points.length,
      rSquared: null,
      slopePerYearMillions: null,
      targetYear: null,
      nextYearForecastMillions: null,
      indicativeBandPlusMinusMillions: null,
      assumptionsAndLimitations: [
        'Minimum n=4 consecutive comparable non-derived observations required for exploratory linear OLS.',
      ],
      reason: `Suppressed: only ${points.length} qualifying comparable points (n < 4).`,
    };
  }

  const xs = points.map((p) => p.year);
  const ys = points.map((p) => p.totalPassengersMillions as number);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  const ssXX = xs.reduce((s, x) => s + (x - meanX) ** 2, 0);
  const ssYY = ys.reduce((s, y) => s + (y - meanY) ** 2, 0);
  const ssXY = xs.reduce((s, x, i) => s + (x - meanX) * (ys[i] - meanY), 0);

  if (ssXX === 0 || ssYY === 0) {
    return {
      airportCode: code,
      windowLabel,
      defensible: false,
      sampleSize: n,
      rSquared: 0,
      slopePerYearMillions: 0,
      targetYear: null,
      nextYearForecastMillions: null,
      indicativeBandPlusMinusMillions: null,
      assumptionsAndLimitations: ['Zero variance in time series.'],
      reason: 'Suppressed: zero variance prevents regression estimation.',
    };
  }

  const slope = ssXY / ssXX;
  const intercept = meanY - slope * meanX;
  const rSq = ssXY ** 2 / (ssXX * ssYY);

  if (rSq < 0.7) {
    return {
      airportCode: code,
      windowLabel,
      defensible: false,
      sampleSize: n,
      rSquared: Number(rSq.toFixed(3)),
      slopePerYearMillions: Number(slope.toFixed(2)),
      targetYear: null,
      nextYearForecastMillions: null,
      indicativeBandPlusMinusMillions: null,
      assumptionsAndLimitations: [
        'Assumes linear stationarity; COVID-19 (2020–2021) creates an extreme structural break.',
      ],
      reason: `Suppressed: OLS R²=${rSq.toFixed(3)} falls below 0.70 threshold due to non-linear structural break.`,
    };
  }

  const targetYear = xs[xs.length - 1] + 1;
  const pred = Math.max(0, Number((slope * targetYear + intercept).toFixed(2)));
  const residuals = ys.map((y, i) => y - (slope * xs[i] + intercept));
  const stdErr = Math.sqrt(
    residuals.reduce((s, r) => s + r * r, 0) / Math.max(1, n - 2)
  );

  const assumptions = [
    'Linear trend assumes no terminal slot bottlenecks, bilateral air-service changes, or macroeconomic shocks.',
    'Small-sample OLS (n=4) has wide confidence intervals and measures fit over short post-pandemic rebound.',
  ];
  if (extraCaution) assumptions.unshift(extraCaution);

  return {
    airportCode: code,
    windowLabel,
    defensible: true,
    sampleSize: n,
    rSquared: Number(rSq.toFixed(3)),
    slopePerYearMillions: Number(slope.toFixed(2)),
    targetYear,
    nextYearForecastMillions: pred,
    indicativeBandPlusMinusMillions: Number((1.96 * stdErr).toFixed(2)),
    assumptionsAndLimitations: assumptions,
    reason: `Exploratory OLS trend passes fit gate (n=${n}, R²=${rSq.toFixed(3)}, slope +${slope.toFixed(2)}M/yr). Use with capacity deceleration caution.`,
  };
}

export function buildV2DecisionBundle(
  dataset: ZfwDatasetPayload,
  options?: {
    weights?: ScoringWeights;
    strictComparability?: boolean;
    missingMode?: MissingCriterionMode;
  }
): V2DecisionBundle {
  const weights = options?.weights ?? DEFAULT_V2_WEIGHTS;
  const strictComparability = options?.strictComparability ?? true;
  const missingMode = options?.missingMode ?? 'penalize_zero';

  const scoredHubs = scoreHubsWithWeights(
    dataset,
    weights,
    strictComparability,
    missingMode
  );

  const scenarios: ScenarioStrategyResult[] = [
    ...SCENARIO_DEFINITIONS.map((def) => {
      const res = scoreHubsWithWeights(
        dataset,
        def.weights,
        strictComparability,
        missingMode
      );
      return {
        id: def.id,
        name: def.name,
        objective: def.objective,
        weights: def.weights,
        rankings: res.map((r) => ({
          airportCode: r.airportCode,
          rank: r.rank,
          score: r.compositeScore,
        })),
        topHub: res[0]?.airportCode ?? null,
        rationaleNote: def.rationaleNote,
      };
    }),
    {
      id: 'custom-active',
      name: 'Active Custom Strategy',
      objective: 'User-configured weight allocation from interactive sliders.',
      weights,
      rankings: scoredHubs.map((r) => ({
        airportCode: r.airportCode,
        rank: r.rank,
        score: r.compositeScore,
      })),
      topHub: scoredHubs[0]?.airportCode ?? null,
      rationaleNote: 'Reflects live interactive slider weights.',
    },
  ];

  const sensitivityByCriterion = {} as Record<
    ScoringCriterionKey,
    SensitivityAnalysisMatrix
  >;
  CRITERION_DEFINITIONS.forEach((def) => {
    sensitivityByCriterion[def.key] = buildSensitivityMatrix(
      dataset,
      weights,
      def.key,
      def.label,
      strictComparability,
      missingMode
    );
  });

  // Separate Statistical Anomalies from Known Reporting Limitations
  const detectedAnomalies: AnomalyRecord[] = [];
  const reportingLimitations: AnomalyRecord[] = [];

  for (const row of dataset.airportAnnualSeries) {
    if (row.totalPassengersMillions === null || row.dataStatus === 'missing') {
      detectedAnomalies.push({
        airportCode: row.airportCode,
        year: row.year,
        category: 'Statistical Anomaly',
        anomalyType: 'Missing Observation',
        severity: 'High',
        metricValue: null,
        explanation: 'Passenger volume is missing; excluded from YoY & scoring.',
      });
    } else if (row.yoyGrowthPct !== null && (row.yoyGrowthPct > 40 || row.yoyGrowthPct < -30)) {
      detectedAnomalies.push({
        airportCode: row.airportCode,
        year: row.year,
        category: 'Statistical Anomaly',
        anomalyType:
          row.yoyGrowthPct < -30 ? 'Pandemic Shock Contraction' : 'Low-Base Recovery Spike',
        severity: row.yoyGrowthPct < -50 ? 'High' : 'Moderate',
        metricValue: row.yoyGrowthPct,
        explanation: `${row.yoyGrowthPct > 0 ? '+' : ''}${row.yoyGrowthPct.toFixed(2)}% annual swing reflects COVID-19 disruption or low-base rebound rather than steady-state growth.`,
      });
    }

    if (row.isComparableSingleAirport === false) {
      reportingLimitations.push({
        airportCode: row.airportCode,
        year: row.year,
        category: 'Known Reporting Limitation',
        anomalyType: 'Scope Break (Emirate-Wide Incl. Al Ain)',
        severity: 'High',
        metricValue: row.totalPassengersMillions,
        explanation:
          row.auditNote ||
          row.comparabilityFlag ||
          'Includes all emirate airports; excluded from single-airport YoY and default ranking.',
      });
    } else if (row.isEstimatedOrDerived) {
      reportingLimitations.push({
        airportCode: row.airportCode,
        year: row.year,
        category: 'Known Reporting Limitation',
        anomalyType: 'Estimated / Backward-Derived Value',
        severity: 'Moderate',
        metricValue: row.totalPassengersMillions,
        explanation:
          row.auditNote ||
          row.sourceQualityFlag ||
          'Derived from partial arrival/growth multipliers rather than independent operator total.',
      });
    }

    if (
      row.verifiedReferenceValueMillion !== null &&
      row.verifiedReferenceValueMillion !== undefined &&
      row.totalPassengersMillions !== null &&
      Math.abs(row.verifiedReferenceValueMillion - row.totalPassengersMillions) > 0.05
    ) {
      reportingLimitations.push({
        airportCode: row.airportCode,
        year: row.year,
        category: 'Known Reporting Limitation',
        anomalyType: 'Secondary Rounding Variance vs. Official Release',
        severity: 'Advisory',
        metricValue: row.verifiedReferenceValueMillion,
        explanation:
          row.externalPrimarySourceCheck ||
          `Primary release (${row.verifiedReferenceValueMillion}M) differs slightly from supplied secondary figure (${row.totalPassengersMillions}M).`,
      });
    }
  }

  // Known dataset-level limitations from SHJ/GCC audit notes
  if ((dataset.auhShjRouteMarkets ?? []).some((r) => r.passengers === null)) {
    reportingLimitations.push({
      airportCode: 'SHJ',
      year: 2023,
      category: 'Known Reporting Limitation',
      anomalyType: 'Undisclosed Route Counts (Jul–Aug Partial)',
      severity: 'Moderate',
      metricValue: null,
      explanation:
        'SHJ routes ranked 2nd–5th (Dhaka, Cairo, Trivandrum, Amman) cover only Jul–Aug 2023 without disclosed passenger counts; preserved as null.',
    });
  }

  // Dual-Window Exploratory Forecast Evaluation
  const dualWindowForecasts: ExploratoryForecastResult[] = [];
  for (const code of ALL_HUBS) {
    const cleanRows = dataset.airportAnnualSeries
      .filter(
        (r) =>
          r.airportCode === code &&
          r.totalPassengersMillions !== null &&
          r.isComparableSingleAirport !== false &&
          !r.isEstimatedOrDerived
      )
      .sort((a, b) => a.year - b.year);

    dualWindowForecasts.push(
      runOlsWindow(
        code,
        'Full Comparable History',
        cleanRows,
        dataset.datasetMeta.isDemoMode
      )
    );

    const postReopenRows = cleanRows.filter((r) => r.year >= 2021);
    dualWindowForecasts.push(
      runOlsWindow(
        code,
        'Post-2021 Rebound Window (2021–2024)',
        postReopenRows,
        dataset.datasetMeta.isDemoMode,
        'Rebound-Slope Caution: Includes 2021->2022 reopening surge (+67% to +127%); 2024 growth already decelerated significantly.'
      )
    );
  }

  return {
    strictComparability,
    missingMode,
    criterionDefinitions: CRITERION_DEFINITIONS,
    scoredHubs,
    scenarios,
    sensitivityByCriterion,
    detectedAnomalies,
    reportingLimitations,
    dualWindowForecasts,
  };
}
