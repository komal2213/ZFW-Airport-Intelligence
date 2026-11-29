import fs from 'fs';
import path from 'path';
import type {
  AirportAnnualRecord,
  AirportCode,
  AirportProfile,
  AuhShjRouteMarketRecord,
  DataAuditSummaryRecord,
  DataStatus,
  DestinationMarketRecord,
  GccAirportBenchmarkRecord,
  MethodologySection,
  SourceRegistryEntry,
  ZfwDatasetPayload,
  ZfwRecommendationItem,
} from '../src/types/intelligence.ts';

const ASSETS_DIR = path.resolve(process.cwd(), 'public', 'assets', 'aistudio');

const CLEANED_FILES = {
  uaeAnnual: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED_924ce9ea.csv',
  gccRanking: 'GCC_Top_Airports_Ranking_2023_CLEANED_20940181.csv',
  dxbCountries: 'DXB_Top_Destination_Countries_CLEANED_5794a4e4.csv',
  auhShjRoutes: 'AUH_SHJ_Top_Routes_and_Markets_CLEANED_57934490.csv',
  auditSummary: 'DATA_AUDIT_SUMMARY_22830ac9.csv',
  cleaningLog: 'CLEANING_LOG_b98f0a6d.txt',
  readmeSources: 'README_data_sources_ef3e7042.txt',
};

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

function parseCsvFile(filePath: string): Array<Record<string, string>> {
  const content = fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, '');
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = values[i] ?? '';
    });
    return obj;
  });
}

function parseNumOrNull(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned || ['na', 'n/a', 'null', 'none', '-'].includes(cleaned.toLowerCase())) {
    return null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function mapAirportNameToCode(rawName: string): AirportCode | null {
  const upper = rawName.toUpperCase();
  if (upper.includes('DXB') || upper.includes('DUBAI')) return 'DXB';
  if (upper.includes('AUH') || upper.includes('ABU DHABI')) return 'AUH';
  if (upper.includes('SHJ') || upper.includes('SHARJAH')) return 'SHJ';
  if (upper.includes('RKT') || upper.includes('RAS AL KHAIMAH')) return 'RKT';
  return null;
}

export function cleanedCsvAssetsExist(): boolean {
  return (
    fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.uaeAnnual)) &&
    fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.gccRanking)) &&
    fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.dxbCountries)) &&
    fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.auhShjRoutes))
  );
}

export function loadRealCleanedDatasetBundle(): ZfwDatasetPayload {
  const annualRows = parseCsvFile(path.join(ASSETS_DIR, CLEANED_FILES.uaeAnnual));
  const gccRows = parseCsvFile(path.join(ASSETS_DIR, CLEANED_FILES.gccRanking));
  const dxbCountryRows = parseCsvFile(path.join(ASSETS_DIR, CLEANED_FILES.dxbCountries));
  const auhShjRows = parseCsvFile(path.join(ASSETS_DIR, CLEANED_FILES.auhShjRoutes));
  const auditRows = fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.auditSummary))
    ? parseCsvFile(path.join(ASSETS_DIR, CLEANED_FILES.auditSummary))
    : [];
  const cleaningLogLines = fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.cleaningLog))
    ? fs
        .readFileSync(path.join(ASSETS_DIR, CLEANED_FILES.cleaningLog), 'utf-8')
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
    : [];
  const sourcingNotesText = fs.existsSync(path.join(ASSETS_DIR, CLEANED_FILES.readmeSources))
    ? fs.readFileSync(path.join(ASSETS_DIR, CLEANED_FILES.readmeSources), 'utf-8')
    : '';

  const yearsSet = new Set<number>();

  const airportAnnualSeries: AirportAnnualRecord[] = [];
  for (const r of annualRows) {
    const code = mapAirportNameToCode(r['airport'] ?? '');
    const year = Number(r['year']);
    if (!code || !Number.isInteger(year)) continue;
    yearsSet.add(year);

    const paxM = parseNumOrNull(r['total_passengers_million']);
    const yoyPct = parseNumOrNull(r['yoy_change_pct']);
    const qualityFlag = r['source_quality_flag'] ?? '';
    const compFlag = r['comparability_flag'] ?? '';
    const auditNote = r['audit_note'] ?? '';

    const isNonComparable = compFlag.toUpperCase().startsWith('NOT DIRECTLY COMPARABLE');
    const isEstOrDerived =
      qualityFlag.toLowerCase().includes('estimated') ||
      qualityFlag.toLowerCase().includes('derived') ||
      auditNote.toLowerCase().includes('estimated') ||
      auditNote.toLowerCase().includes('derived');

    let status: DataStatus = 'verified';
    if (paxM === null) status = 'missing';
    else if (isEstOrDerived || isNonComparable) status = 'estimated';

    airportAnnualSeries.push({
      airportCode: code,
      airportLabel: r['airport'],
      year,
      totalPassengersMillions: paxM,
      internationalSharePct: null, // Explicitly absent from public annual traffic CSV
      transitSharePct: null, // Explicitly absent from public annual traffic CSV
      yoyGrowthPct: yoyPct,
      dataStatus: status,
      source: r['source'] || CLEANED_FILES.uaeAnnual,
      confidenceNote: auditNote || qualityFlag || 'Cleaned CSV record',
      sourceQualityFlag: qualityFlag,
      comparabilityFlag: compFlag,
      auditNote,
      isComparableSingleAirport: !isNonComparable,
      isEstimatedOrDerived: isEstOrDerived,
      externalPrimarySourceCheck: r['external_primary_source_check'] ?? '',
      verifiedReferenceValueMillion: parseNumOrNull(r['verified_reference_value_million']),
    });
  }

  // DXB Top Destination Countries (2018, 2022, 2023)
  const dxbByCountryYear = new Map<string, number>();
  for (const r of dxbCountryRows) {
    const yr = Number(r['year']);
    const name = (r['country'] ?? '').trim();
    const paxM = parseNumOrNull(r['passengers_million']);
    if (Number.isInteger(yr) && name && paxM !== null) {
      dxbByCountryYear.set(`${name.toLowerCase()}::${yr}`, paxM);
    }
  }

  const COUNTRY_META: Record<string, { code: string; region: string; tier: 'GCC' | 'International' }> = {
    india: { code: 'IND', region: 'South Asia', tier: 'International' },
    'saudi arabia': { code: 'SAU', region: 'GCC', tier: 'GCC' },
    'united kingdom': { code: 'GBR', region: 'Western Europe', tier: 'International' },
    china: { code: 'CHN', region: 'East Asia', tier: 'International' },
    pakistan: { code: 'PAK', region: 'South Asia', tier: 'International' },
    'united states': { code: 'USA', region: 'North America', tier: 'International' },
    russia: { code: 'RUS', region: 'Eurasia', tier: 'International' },
    germany: { code: 'DEU', region: 'Western Europe', tier: 'International' },
  };

  const destinationMarkets: DestinationMarketRecord[] = [];
  for (const r of dxbCountryRows) {
    const yr = Number(r['year']);
    const rank = parseNumOrNull(r['rank']);
    const name = (r['country'] ?? '').trim();
    const paxM = parseNumOrNull(r['passengers_million']);
    if (!Number.isInteger(yr) || !name) continue;
    yearsSet.add(yr);

    const meta = COUNTRY_META[name.toLowerCase()] ?? {
      code: name.slice(0, 3).toUpperCase(),
      region: 'International',
      tier: 'International' as const,
    };

    const prevPaxM = dxbByCountryYear.get(`${name.toLowerCase()}::${yr - 1}`) ?? null;
    const validYoy =
      paxM !== null && prevPaxM !== null && prevPaxM > 0
        ? Number((((paxM - prevPaxM) / prevPaxM) * 100).toFixed(1))
        : null;

    const paxThousands = paxM !== null ? Number((paxM * 1000).toFixed(1)) : null;

    destinationMarkets.push({
      countryCode: meta.code,
      countryName: name,
      region: meta.region,
      tier: meta.tier,
      year: yr,
      rank,
      totalPaxThousands: paxThousands,
      yoyGrowthPct: validYoy,
      dxbPaxThousands: paxThousands,
      auhPaxThousands: null,
      shjPaxThousands: null,
      rktPaxThousands: null,
      dataStatus: paxThousands === null ? 'missing' : 'verified',
      source: r['source'] || CLEANED_FILES.dxbCountries,
      sourceQualityFlag: r['source_quality_flag'] ?? '',
      notes: r['audit_note'] || 'Selected DXB top-country record',
    });
  }

  const gccBenchmark2023: GccAirportBenchmarkRecord[] = [];
  for (const r of gccRows) {
    const rank2023 = Number(r['rank_2023']);
    const airportName = r['airport'] ?? '';
    const paxM = parseNumOrNull(r['total_passengers_2023_million']);
    if (!Number.isInteger(rank2023) || paxM === null) continue;
    const codeMatch = airportName.match(/\(([A-Z]{3})\)/);
    const code = codeMatch ? codeMatch[1] : airportName.slice(0, 3).toUpperCase();
    gccBenchmark2023.push({
      rank2023,
      airportCode: code,
      airportName,
      city: r['city'] ?? '',
      totalPassengers2023Million: paxM,
      source: r['source'] ?? '',
      comparabilityFlag: r['comparability_flag'] ?? '',
      sourceQualityFlag: r['source_quality_flag'] ?? '',
      auditNote: r['audit_note'] ?? '',
      isUaeHub: ['DXB', 'AUH', 'SHJ', 'RKT'].includes(code),
    });
  }

  const auhShjRouteMarkets: AuhShjRouteMarketRecord[] = auhShjRows.map((r) => ({
    airport: (r['airport'] ?? 'AUH').trim().toUpperCase() === 'SHJ' ? 'SHJ' : 'AUH',
    period: r['period'] ?? '',
    metricType: (r['metric_type'] ?? 'destination_route_note') as AuhShjRouteMarketRecord['metricType'],
    name: r['name'] ?? '',
    passengers: parseNumOrNull(r['passengers']),
    source: r['source'] ?? '',
    sourceQualityFlag: r['source_quality_flag'] ?? '',
    comparabilityFlag: r['comparability_flag'] ?? '',
    auditNote: r['audit_note'] ?? '',
  }));

  const dataAuditSummary: DataAuditSummaryRecord[] = auditRows.map((r) => ({
    file: r['file'] ?? '',
    rows: Number(r['rows'] ?? 0),
    originalColumns: Number(r['original_columns'] ?? 0),
    duplicateCheck: r['duplicate_check'] ?? '',
    issues: r['issues'] ?? '',
    handlingDecision: r['handling_decision'] ?? '',
  }));

  const airportProfiles: AirportProfile[] = [
    {
      code: 'DXB',
      name: 'Dubai International',
      emirate: 'Dubai',
      operator: 'Dubai Airports',
      terminalProfile: 'Terminal-level passenger breakdown unavailable in public open sources.',
      luxuryConcourseReadiness:
        'Largest international traffic base (92.3M in 2024; 86.99M verified 2023 operator reference) with broad GCC (#2 Saudi Arabia 6.7M) & global Tier-1 country coverage.',
      primaryCarrierStructure: 'Full-service global long-haul & regional hub.',
      retailFootprintNotes:
        'Highest multi-year evidence density (10 reported years across 2013–2024; 2015–2016 gap not filled).',
      dataStatus: 'verified',
      source: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED & DXB_Top_Destination_Countries_CLEANED',
    },
    {
      code: 'AUH',
      name: 'Abu Dhabi International (Zayed International)',
      emirate: 'Abu Dhabi',
      operator: 'Abu Dhabi Airports / SCAD',
      terminalProfile: '2023 figure (22.4M) covers all Abu Dhabi emirate airports incl. Al Ain (excluded from single-airport YoY).',
      luxuryConcourseReadiness:
        'Strong luxury origin signals (2023 arrivals: Western Europe 1.9M, GCC 1.6M, East Asia 822.8k; 2022 London Heathrow 712k route), pending standalone 2023–2024 terminal traffic confirmation.',
      primaryCarrierStructure: 'Flag-carrier + widebody O&D / transit network.',
      retailFootprintNotes:
        '2019 (21.2M) is estimated as 2x reported arrivals; standalone 2024 figure absent in integrated CSV.',
      dataStatus: 'estimated',
      source: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED & AUH_SHJ_Top_Routes_and_Markets_CLEANED',
    },
    {
      code: 'SHJ',
      name: 'Sharjah International',
      emirate: 'Sharjah',
      operator: 'Sharjah Airport Authority',
      terminalProfile: 'No annual route-level breakdown published; partial Jul–Aug 2023 corridor note only.',
      luxuryConcourseReadiness:
        'Consistent post-pandemic growth (13.6M in 2019 -> 17.1M in 2024, Index 125.7); route mix tilts regional/value-carrier (Doha, Dhaka, Cairo, Trivandrum, Amman).',
      primaryCarrierStructure: 'Regional / low-cost & GCC short-haul hub.',
      retailFootprintNotes:
        '2023 official release (15,356,212) matches supplied 15.36M; 2013–2018 rows absent.',
      dataStatus: 'verified',
      source: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED & AUH_SHJ_Top_Routes_and_Markets_CLEANED',
    },
    {
      code: 'RKT',
      name: 'Ras Al Khaimah International',
      emirate: 'Ras Al Khaimah',
      operator: 'RAK Airport',
      terminalProfile: 'No country-of-origin or route-level CSV records available.',
      luxuryConcourseReadiness:
        'Emerging regional airport (0.66M in 2024); small absolute scale and derived 2022–2023 estimates limit immediate fine-jewellery flagship viability.',
      primaryCarrierStructure: 'Point-to-point regional & charter leisure traffic.',
      retailFootprintNotes:
        'Major reporting gap across 2014–2021; 2022 (0.33M) and 2023 (0.52M) derived backward from 2024 +28% report.',
      dataStatus: 'estimated',
      source: 'UAE_Airport_Annual_Passenger_Traffic_CLEANED',
    },
  ];

  const sourceRegistry: SourceRegistryEntry[] = [
    {
      id: 'src-uae-annual',
      sourceName: CLEANED_FILES.uaeAnnual,
      publisher: 'Dubai Airports / Abu Dhabi Airports / SCAD / Sharjah Airport Authority / RAK Airport',
      coverageScope: 'Annual total passenger volume (M) across DXB, AUH, SHJ, RKT (26 rows)',
      yearsCovered: '2013–2024 (with airport-specific gaps)',
      updateCadence: 'Annual Audit Snapshot',
      reliabilityTier: 'Secondary / Operator Release',
      reportingCaveats:
        'Includes 1 non-comparable emirate-wide row (AUH 2023 incl. Al Ain) and estimated/derived points (DXB 2017, AUH 2019, RKT 2022–2023).',
      dataStatus: 'verified',
    },
    {
      id: 'src-gcc-ranking',
      sourceName: CLEANED_FILES.gccRanking,
      publisher: 'Airport Authorities / GASTAT / SCAD / Media Releases',
      coverageScope: '8 Middle East airports (2023 total passenger comparison)',
      yearsCovered: '2023',
      updateCadence: 'Single-Year Benchmark',
      reliabilityTier: 'Secondary / Operator Release',
      reportingCaveats:
        'Not a like-for-like international ranking: IST, JED, RUH mix domestic & Hajj/Umrah traffic; RUH 2023 derived from 2024 +18% GASTAT report.',
      dataStatus: 'estimated',
    },
    {
      id: 'src-dxb-countries',
      sourceName: CLEANED_FILES.dxbCountries,
      publisher: 'Dubai Airports Fact Files / Moodie Davitt / TR Business',
      coverageScope: 'Selected top destination countries for DXB (16 rows)',
      yearsCovered: '2018, 2022, 2023',
      updateCadence: 'Selected Reporting Snapshots',
      reliabilityTier: 'Secondary / Operator Release',
      reportingCaveats:
        'Selected top-ranked corridors only (Russia & Germany tied at rank 6 in 2023); not a complete nationality distribution.',
      dataStatus: 'verified',
    },
    {
      id: 'src-auh-shj-routes',
      sourceName: CLEANED_FILES.auhShjRoutes,
      publisher: 'Abu Dhabi Airports / SCAD / Sharjah Airport Authority',
      coverageScope: 'AUH country/airport/region corridors (2021–2023) & SHJ Jul–Aug 2023 routes (22 rows)',
      yearsCovered: '2021–2023 (non-uniform periods)',
      updateCadence: 'Irregular / Partial Snapshots',
      reliabilityTier: 'Secondary / Operator Release',
      reportingCaveats:
        'Strictly partitioned by metric_type & period; SHJ routes 2–5 lack disclosed individual passenger counts (kept blank/null).',
      dataStatus: 'estimated',
    },
  ];

  const recommendations: ZfwRecommendationItem[] = [
    {
      id: 'rec-dxb-scale',
      title: 'Primary Flagship Evaluation at DXB Anchored on Tier-1 Country Proof',
      hubScope: 'DXB (Dubai International)',
      marketScope: 'India (11.9M), Saudi Arabia GCC #2 (6.7M, +36.7% YoY), UK (5.9M), US (3.6M)',
      retailFormat: 'Flagship Maison / Duty-Free Concourse Evaluation',
      priorityPhase: 'Phase 1 · Validation',
      rationale:
        'DXB combines 92.3M verified 2024 scale (+6.83% above 2019 baseline) with the strongest multi-year continuity and explicit GCC + long-haul luxury feeder evidence.',
      evidenceDependencies:
        'Public CSVs lack terminal-by-terminal split and luxury spend per departing passenger; require commercial RFP terminal footfall & dwell-time tables.',
      gatingCondition: 'Gate commercial bid on verified concourse-level dwell & luxury conversion audit.',
      dataStatus: 'verified',
    },
    {
      id: 'rec-auh-verification',
      title: 'Conditional AUH Luxury Scoping Contingent on Standalone 2023–2024 Verification',
      hubScope: 'AUH (Abu Dhabi / Zayed International)',
      marketScope: 'Western Europe (1.9M arrivals), GCC (1.6M), London Heathrow (712k route)',
      retailFormat: 'Curated Boutique / High-Net-Worth Terminal Scoping',
      priorityPhase: 'Phase 2 · Pilot Footprint',
      rationale:
        '2023 SCAD regional arrivals confirm affluent feeder profiles (Western Europe & GCC), but 22.4M annual headline mixes Al Ain and 2024 is absent from CSV.',
      evidenceDependencies:
        'Standalone Zayed International Airport 2023–2024 traffic split excluding Al Ain.',
      gatingCondition: 'Hold capital commitment until standalone AUH-only annual volume is verified.',
      dataStatus: 'estimated',
    },
    {
      id: 'rec-shj-defer-luxury',
      title: 'Track SHJ Rapid Volume Recovery Separately from High-Horology Tier',
      hubScope: 'SHJ (Sharjah International)',
      marketScope: 'Doha (124k Jul–Aug 2023), Dhaka, Cairo, Trivandrum, Amman (undisclosed counts)',
      retailFormat: 'Defer High-Ticket Flagship / Evaluate Accessible Gift Format Only',
      priorityPhase: 'Phase 3 · Scale & Flagship',
      rationale:
        'SHJ posts the highest 2019 recovery index (125.7 at 17.1M in 2024), yet available corridor disclosures reflect regional value/VFR routes rather than verified high-spend luxury corridors.',
      evidenceDependencies: 'Full-year SHJ destination breakdown & average duty-free basket spend.',
      gatingCondition: 'Do not allocate flagship luxury jewellery capex on aggregate passenger growth alone.',
      dataStatus: 'verified',
    },
    {
      id: 'rec-rkt-hold',
      title: 'Maintain Watchlist-Only Posture on RKT Due to Scale & Derived Series',
      hubScope: 'RKT (Ras Al Khaimah International)',
      marketScope: 'No corridor breakdown published',
      retailFormat: 'Defer Retail Entry',
      priorityPhase: 'Phase 3 · Scale & Flagship',
      rationale:
        'At 0.66M passengers in 2024 (with 2014–2021 unrecorded and 2022–2023 backward-derived), RKT lacks both scale and corridor evidence for fine jewellery airport expansion.',
      evidenceDependencies: 'Primary annual reports covering continuous multi-year traffic and tourist origin mix.',
      gatingCondition: 'Exclude from active capital allocation.',
      dataStatus: 'estimated',
    },
  ];

  const methodologyNotes: MethodologySection[] = [
    {
      id: 'meth-yoy',
      title: 'Valid Consecutive YoY Growth & Non-Comparable Exclusion',
      summary:
        'YoY change is computed strictly where the same airport has consecutive single-airport annual totals (t and t-1) under a comparable boundary.',
      formulaOrRule: 'YoY_t = ((Pax_t - Pax_{t-1}) / Pax_{t-1}) × 100 | Excluded when AUH 2023 mixes Al Ain',
      points: [
        'Missing gap years (e.g., DXB 2015–2016, AUH 2015–2018 & 2024, SHJ 2013–2018, RKT 2014–2021) are never interpolated.',
        'AUH 2023 (22.4M) is excluded from single-airport YoY and default rankings unless the user explicitly enables Emirate-Wide Exploratory inclusion.',
      ],
    },
    {
      id: 'meth-baseline',
      title: 'Pre-Pandemic 2019 Baseline Indexing',
      summary:
        'Tracks structural recovery relative to 2019 (2019 = 100.0) while preserving caveat flags where 2019 is estimated or missing.',
      formulaOrRule: 'Index_t = (Pax_t / Pax_2019) × 100 ; Delta_% = ((Pax_t - Pax_2019) / Pax_2019) × 100',
      points: [
        'DXB (2019: 86.4M) reached Index 106.8 in 2024 (92.3M, +6.83%).',
        'SHJ (2019: 13.6M) reached Index 125.7 in 2024 (17.1M, +25.74%).',
        'AUH uses an estimated 2019 baseline (21.2M = 2× 10.6M arrivals); RKT has no 2019 record and shows Baseline Unavailable.',
      ],
    },
    {
      id: 'meth-mcda',
      title: 'Weighted Multi-Criteria Scoring, Scenarios & Sensitivity',
      summary:
        'Evaluates DXB, AUH, SHJ, and RKT using five purely observable criteria with normalized weights summing to 100%.',
      formulaOrRule: 'Score_i = Σ_k [ w_norm,k × Norm_k(hub_i) ], where w_norm,k = w_k / Σ w_j',
      points: [
        'Supports both Missing-as-Zero Penalty Mode and Proportional Available-Dimension Redistribution so incomplete hubs (AUH/RKT) can be stress-tested fairly.',
        'Sensitivity engine sweeps any selected criterion from 0% to 100% in 5% steps while scaling remaining criteria proportionally to identify exact rank crossover thresholds.',
      ],
    },
    {
      id: 'meth-forecast',
      title: 'Dual-Window Exploratory OLS Forecast Gate',
      summary:
        'Prevents misleading extrapolations across pandemic structural breaks or short/derived series.',
      formulaOrRule: 'Gate Pass iff Comparable Non-Derived n ≥ 4 AND OLS R² ≥ 0.70',
      points: [
        'Full-history linear fits fail R² ≥ 0.70 due to the 2020–2021 COVID contraction shock and are suppressed.',
        'Post-2021 recovery sub-windows (2021–2024, n=4 for DXB/SHJ) mathematically pass R² ≥ 0.70 but carry an explicit Rebound-Slope Caution because post-lockdown reopening gains (+127% DXB 2022) bias linear slopes upward vs decelerated 2024 growth (+6.24%).',
      ],
    },
  ];

  return {
    datasetMeta: {
      datasetId: 'zfw-cleaned-unit19-bundle-v2',
      title: 'UAE Aviation Intelligence — Integrated Cleaned CSV Bundle (DXB · AUH · SHJ · RKT)',
      isDemoMode: false,
      preparedBy: 'ZFW Cleaned Aviation Pipeline (Unit 19 Verified Integration)',
      schemaVersion: '2.0.0',
      lastUpdated: '2026-09',
      coverageYears: [...yearsSet].sort((a, b) => a - b),
      disclaimer:
        'Computed directly from cleaned UAE airport & corridor CSV datasets. Missing cells, secondary estimates, and AUH 2023 emirate-wide scope flags are preserved transparently.',
    },
    airportProfiles,
    airportAnnualSeries,
    destinationMarkets,
    gccBenchmark2023,
    auhShjRouteMarkets,
    dataAuditSummary,
    cleaningLogLines,
    sourcingNotesText,
    sourceRegistry,
    recommendations,
    methodologyNotes,
  };
}
