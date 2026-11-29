/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDatasetAnalytics } from '../server/dataProcessor.ts';
import { loadRealCleanedDatasetBundle } from '../server/realCsvLoader.ts';
import type { ZfwDatasetPayload } from '../src/types/intelligence.ts';

test('cleaned CSV bundle rejects RKT +26.9% derived YoY while preserving DXB, SHJ, and missing AUH 2024', () => {
  const dataset = loadRealCleanedDatasetBundle();
  const analytics = computeDatasetAnalytics(dataset);

  assert.equal(analytics.referenceYear, 2024);
  // Partial 3-airport aggregate (92.3 + 17.1 + 0.66 = 110.06 -> 110.1M)
  assert.equal(analytics.totalUaePassengersMillions, 110.1);
  // Weighted YoY excludes RKT's derived 0.52M baseline: (92.3 + 17.1 - 86.88 - 15.36) / (86.88 + 15.36) = +7.0%
  assert.equal(analytics.uaeYoYWeightedPct, 7.0);

  const byCode = new Map(analytics.hubSummaries.map((h) => [h.airportCode, h]));

  const rkt = byCode.get('RKT');
  assert.ok(rkt, 'RKT hub summary should exist');
  assert.equal(rkt.latestPassengersMillions, 0.66);
  assert.equal(rkt.latestYoyGrowthPct, null, 'RKT 2024 YoY must be null, never +26.9%');
  assert.notEqual(rkt.latestYoyGrowthPct, 26.9);

  const dxb = byCode.get('DXB');
  assert.ok(dxb, 'DXB hub summary should exist');
  assert.equal(dxb.latestPassengersMillions, 92.3);
  assert.equal(dxb.latestYoyGrowthPct, 6.24);
  assert.equal(dxb.latestDataStatus, 'verified');

  const shj = byCode.get('SHJ');
  assert.ok(shj, 'SHJ hub summary should exist');
  assert.equal(shj.latestPassengersMillions, 17.1);
  assert.equal(shj.latestYoyGrowthPct, 11.33);
  assert.equal(shj.latestDataStatus, 'estimated');

  const auh = byCode.get('AUH');
  assert.ok(auh, 'AUH hub summary should exist');
  assert.equal(auh.latestPassengersMillions, null, 'AUH 2024 must remain unavailable');
  assert.equal(auh.latestYoyGrowthPct, null, 'AUH 2024 YoY must remain unavailable');
  assert.equal(auh.latestDataStatus, 'missing');
});

test('derived or estimated baselines cannot generate fallback YoY on synthetic/uploaded datasets', () => {
  const base = loadRealCleanedDatasetBundle();
  const customDataset: ZfwDatasetPayload = {
    ...base,
    datasetMeta: {
      ...base.datasetMeta,
      datasetId: 'zfw-custom-test-derived-guard',
    },
    airportAnnualSeries: [
      {
        airportCode: 'DXB',
        year: 2023,
        totalPassengersMillions: 80.0,
        internationalSharePct: null,
        transitSharePct: null,
        yoyGrowthPct: null,
        dataStatus: 'verified',
        source: 'Primary operator report',
        confidenceNote: 'Observed total',
        isComparableSingleAirport: true,
        isEstimatedOrDerived: false,
      },
      {
        airportCode: 'DXB',
        year: 2024,
        totalPassengersMillions: 88.0,
        internationalSharePct: null,
        transitSharePct: null,
        yoyGrowthPct: null,
        dataStatus: 'verified',
        source: 'Primary operator report',
        confidenceNote: 'Observed total',
        isComparableSingleAirport: true,
        isEstimatedOrDerived: false,
      },
      {
        airportCode: 'RKT',
        year: 2023,
        totalPassengersMillions: 0.52,
        internationalSharePct: null,
        transitSharePct: null,
        yoyGrowthPct: null,
        dataStatus: 'estimated',
        source: 'Derived: 661,765 passengers in 2024 was a 28% increase on 2023',
        confidenceNote: 'Derived estimate; do not treat as an independently reported observed value.',
        auditNote: 'Derived estimate; do not treat as an independently reported observed value.',
        isComparableSingleAirport: true,
        isEstimatedOrDerived: true,
      },
      {
        airportCode: 'RKT',
        year: 2024,
        totalPassengersMillions: 0.66,
        internationalSharePct: null,
        transitSharePct: null,
        yoyGrowthPct: 26.9,
        dataStatus: 'verified',
        source: 'RAK Airport 2024 press summary',
        confidenceNote: 'Review source',
        isComparableSingleAirport: true,
        isEstimatedOrDerived: false,
      },
      {
        airportCode: 'SHJ',
        year: 2023,
        totalPassengersMillions: 10.0,
        internationalSharePct: null,
        transitSharePct: null,
        yoyGrowthPct: null,
        dataStatus: 'estimated',
        source: 'Estimated proxy total',
        confidenceNote: 'Estimated figure',
        isComparableSingleAirport: true,
        isEstimatedOrDerived: true,
      },
      {
        airportCode: 'SHJ',
        year: 2024,
        totalPassengersMillions: 12.0,
        internationalSharePct: null,
        transitSharePct: null,
        yoyGrowthPct: null,
        dataStatus: 'verified',
        source: 'Secondary report',
        confidenceNote: 'Observed total',
        isComparableSingleAirport: true,
        isEstimatedOrDerived: false,
      },
    ],
  };

  const analytics = computeDatasetAnalytics(customDataset);
  const byCode = new Map(analytics.hubSummaries.map((h) => [h.airportCode, h]));

  // Clean observed consecutive non-derived years still calculate fallback YoY (+10.0%)
  assert.equal(byCode.get('DXB')?.latestYoyGrowthPct, 10.0);
  // Explicit derived prior baseline blocks pre-populated 26.9%
  assert.equal(byCode.get('RKT')?.latestYoyGrowthPct, null);
  // Estimated prior baseline blocks fallback YoY calculation
  assert.equal(byCode.get('SHJ')?.latestYoyGrowthPct, null);
  // Weighted UAE YoY uses only DXB (88 vs 80 = +10.0%), excluding derived/estimated baselines
  assert.equal(analytics.uaeYoYWeightedPct, 10.0);
});
