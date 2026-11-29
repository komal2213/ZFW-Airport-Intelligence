import type {
  AnalyticsFilter,
  DatasetApiResponse,
  MissingCriterionMode,
  ScoringWeights,
  ZfwDatasetPayload,
} from '../types/intelligence';

export async function fetchCurrentDataset(
  filters?: Partial<AnalyticsFilter>,
  v2Options?: {
    strictComparability?: boolean;
    missingMode?: MissingCriterionMode;
    weights?: ScoringWeights;
  }
): Promise<DatasetApiResponse> {
  const params = new URLSearchParams();
  if (filters?.airport) params.set('airport', filters.airport);
  if (filters?.year !== undefined) params.set('year', String(filters.year));
  if (filters?.tier) params.set('tier', filters.tier);
  if (filters?.status) params.set('status', filters.status);

  if (v2Options?.strictComparability !== undefined) {
    params.set('strictComparability', String(v2Options.strictComparability));
  }
  if (v2Options?.missingMode) {
    params.set('missingMode', v2Options.missingMode);
  }
  if (v2Options?.weights) {
    params.set('wScale', String(v2Options.weights.scale));
    params.set('wRecovery', String(v2Options.weights.recovery));
    params.set('wMomentum', String(v2Options.weights.momentum));
    params.set('wMarket', String(v2Options.weights.marketDepth));
    params.set('wReliability', String(v2Options.weights.reliability));
  }

  const queryString = params.toString();
  const res = await fetch(`/api/datasets/current${queryString ? `?${queryString}` : ''}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to load ZFW intelligence dataset.');
  }
  return res.json();
}

export async function fetchDatasetSchema(): Promise<{
  schemaVersion: string;
  pythonIntegrationGuide: {
    description: string;
    requiredTopLevelKeys: string[];
    allowedDataStatusValues: string[];
  };
  sampleTemplate: ZfwDatasetPayload;
}> {
  const res = await fetch('/api/datasets/schema');
  if (!res.ok) {
    throw new Error('Failed to retrieve Python integration schema.');
  }
  return res.json();
}

export async function importCleanedDataset(
  payload: unknown
): Promise<DatasetApiResponse & { message: string }> {
  const res = await fetch('/api/datasets/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailText = Array.isArray(data.details) ? ` (${data.details.join('; ')})` : '';
    throw new Error((data.error || 'Dataset validation failed') + detailText);
  }
  return data;
}

export async function importCsvDatasetFiles(
  files: Array<{ name: string; content: string }>
): Promise<DatasetApiResponse & { message: string }> {
  const res = await fetch('/api/datasets/import-csv', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailText = Array.isArray(data.details) ? ` (${data.details.join('; ')})` : '';
    throw new Error((data.error || 'CSV ingestion failed') + detailText);
  }
  return data;
}

export async function resetToDemoDataset(): Promise<DatasetApiResponse & { message: string }> {
  const res = await fetch('/api/datasets/reset', {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error('Failed to restore demo baseline dataset.');
  }
  return res.json();
}

export async function runStrategicAnalysis(params: {
  query: string;
  focusModule: string;
}): Promise<{
  analysis: string;
  modelUsed: string;
  thinkingLevel: string;
  isDemoMode: boolean;
  referenceYear: number;
}> {
  const res = await fetch('/api/intelligence/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Strategic synthesis request failed.');
  }
  return data;
}
