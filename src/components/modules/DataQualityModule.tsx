import { useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type {
  AggregatedMetrics,
  AirportCode,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import {
  fetchDatasetSchema,
  importCleanedDataset,
  importCsvDatasetFiles,
  resetToDemoDataset,
} from '../../services/intelligenceApi';
import { DataStatusIndicator } from '../ui/DataStatusIndicator';

interface DataQualityModuleProps {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
  onDatasetUpdated: (next: ZfwDatasetPayload, nextAnalytics: AggregatedMetrics) => void;
}

export function DataQualityModule({
  dataset,
  analytics,
  onDatasetUpdated,
}: DataQualityModuleProps) {
  const [jsonInput, setJsonInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const years = [...new Set(dataset.airportAnnualSeries.map((r) => r.year))].sort(
    (a, b) => a - b
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setJsonInput(text);
      setStatusMsg(null);
    } catch {
      setStatusMsg({ type: 'error', text: 'Unable to read selected JSON file.' });
    }
  };

  const handleCsvBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setIsProcessing(true);
    setStatusMsg(null);
    try {
      const files = await Promise.all(
        Array.from(fileList)
          .slice(0, 6)
          .map(async (f) => ({
            name: f.name,
            content: await f.text(),
          }))
      );
      const res = await importCsvDatasetFiles(files);
      onDatasetUpdated(res.dataset, res.analytics);
      setStatusMsg({ type: 'success', text: res.message });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to ingest CSV files.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleImportSubmit = async () => {
    if (!jsonInput.trim()) {
      setStatusMsg({
        type: 'error',
        text: 'Paste or upload a Python-cleaned JSON dataset before importing.',
      });
      return;
    }
    setIsProcessing(true);
    setStatusMsg(null);
    try {
      const parsed = JSON.parse(jsonInput);
      const res = await importCleanedDataset(parsed);
      onDatasetUpdated(res.dataset, res.analytics);
      setStatusMsg({ type: 'success', text: res.message });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Invalid JSON syntax or schema mismatch.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const schema = await fetchDatasetSchema();
      const blob = new Blob([JSON.stringify(schema.sampleTemplate, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'zfw_nexus_python_schema_template.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Could not download Python JSON schema template.',
      });
    }
  };

  const handleResetDemo = async () => {
    setIsProcessing(true);
    setStatusMsg(null);
    try {
      const res = await resetToDemoDataset();
      onDatasetUpdated(res.dataset, res.analytics);
      setJsonInput('');
      setStatusMsg({ type: 'success', text: res.message });
    } catch (err: unknown) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to reset dataset.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-4">
          <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8]">Total Tracked Cells</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#230E18] dark:text-[#FAF6F0]">
            {analytics.dataQuality.totalRecords}
          </p>
        </div>
        <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-4">
          <p className="text-xs text-[#28593E] dark:text-[#84D8A7]">Verified</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#28593E] dark:text-[#84D8A7]">
            {analytics.dataQuality.verifiedCount}
          </p>
        </div>
        <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-4">
          <p className="text-xs text-[#874752] dark:text-[#D4949F]">Demo Placeholder</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#874752] dark:text-[#D4949F]">
            {analytics.dataQuality.demoCount}
          </p>
        </div>
        <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-4">
          <p className="text-xs text-[#8C6520] dark:text-[#D2B06B]">Estimated</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#8C6520] dark:text-[#D2B06B]">
            {analytics.dataQuality.estimatedCount}
          </p>
        </div>
        <div className="bg-[#FFFDF9] dark:bg-[#230D17]/80 border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-4">
          <p className="text-xs text-[#7D2430] dark:text-[#F099A4]">Missing / Null</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#7D2430] dark:text-[#F099A4]">
            {analytics.dataQuality.missingCount}
          </p>
        </div>
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="mb-4">
          <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
            Hub × Year Provenance Audit Matrix
          </h2>
          <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5">
            Transparent record-level classification distinguishing Demo, Verified, Estimated, and Missing observations
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Hub</th>
                {years.map((yr) => (
                  <th key={yr} className="py-2.5 px-3 font-mono">
                    {yr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
              {(['DXB', 'AUH', 'SHJ', 'RKT'] as AirportCode[]).map((code) => (
                <tr key={code}>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#4A1224] dark:text-[#D2B06B]">
                    {code}
                  </td>
                  {years.map((yr) => {
                    const rec = dataset.airportAnnualSeries.find(
                      (r) => r.airportCode === code && r.year === yr
                    );
                    return (
                      <td key={yr} className="py-3 px-3">
                        {rec ? (
                          <div className="space-y-0.5">
                            <DataStatusIndicator
                              status={rec.dataStatus}
                              compact
                              source={rec.source}
                            />
                            <div className="font-mono text-[11px] text-[#5C444E] dark:text-[#C9B7A2] tabular-nums">
                              {rec.totalPassengersMillions !== null
                                ? `${rec.totalPassengersMillions.toFixed(1)}M`
                                : 'Null'}
                              {' · '}
                              {rec.transitSharePct !== null
                                ? `Tr ${rec.transitSharePct}%`
                                : 'Tr N/A'}
                            </div>
                          </div>
                        ) : (
                          <DataStatusIndicator status="missing" compact />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0] mb-4">
          Source Reliability &amp; Reporting Caveats Registry
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[#6B535D] dark:text-[#D2B06B]">
                <th className="py-2.5 pr-4">Source / Authority</th>
                <th className="py-2.5 px-3">Coverage</th>
                <th className="py-2.5 px-3">Tier</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3">Reporting Caveats</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#D2B06B]/10">
              {dataset.sourceRegistry.map((src) => (
                <tr key={src.id}>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-[#230E18] dark:text-[#FAF6F0]">
                      {src.sourceName}
                    </div>
                    <div className="text-[#6B535D] dark:text-[#C9B7A2]">{src.publisher}</div>
                  </td>
                  <td className="py-3 px-3 text-[#4A2E39] dark:text-[#D8CBB8]">
                    <div>{src.coverageScope}</div>
                    <div className="font-mono text-[11px] text-[#6B535D] dark:text-[#C9B7A2]">
                      {src.yearsCovered} · {src.updateCadence}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#4A1224] dark:text-[#D2B06B] whitespace-nowrap">
                    {src.reliabilityTier}
                  </td>
                  <td className="py-3 px-3">
                    <DataStatusIndicator status={src.dataStatus} compact />
                  </td>
                  <td className="py-3 pl-3 text-[#5C444E] dark:text-[#D8CBB8] max-w-md leading-relaxed">
                    {src.reportingCaveats}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              CSV &amp; Python-Cleaned Dataset Integration Pipeline
            </h2>
            <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8] mt-0.5 max-w-2xl">
              Upload up to 4 original ZFW airport CSV files directly or paste a validated JSON export from the Python analytics core. Missing cells remain null without synthetic interpolation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D8CBB8] dark:border-[#D2B06B]/30 text-[#230E18] dark:text-[#FAF6F0] hover:bg-[#FAF6F0] dark:hover:bg-[#331422] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download JSON Schema</span>
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={isProcessing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D8CBB8] dark:border-[#D4949F]/30 text-[#874752] dark:text-[#D4949F] hover:bg-[#FAF6F0] dark:hover:bg-[#331422] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Demo Baseline</span>
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4A1224] dark:bg-[#D2B06B] text-xs font-semibold text-[#FAF6F0] dark:text-[#16080F] hover:bg-[#5E182F] dark:hover:bg-[#E1C386] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Original CSV Files (1–4 CSVs)</span>
              <input
                type="file"
                accept=".csv,text/csv"
                multiple
                onChange={handleCsvBatchUpload}
                className="sr-only"
              />
            </label>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F2EAE0] dark:bg-[#331422] text-xs font-medium text-[#230E18] dark:text-[#FAF6F0] hover:bg-[#E4D8CA] dark:hover:bg-[#4A1224] transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Select Cleaned JSON File</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            <span className="text-xs text-[#6B535D] dark:text-[#C9B7A2]">
              Upload raw ZFW CSV files directly or paste Python-cleaned JSON below
            </span>
          </div>

          <textarea
            rows={6}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{"datasetMeta": { "title": "UAE Verified Aviation Dataset", "isDemoMode": false, ... }}'
            className="w-full p-3.5 rounded-lg bg-[#FAF6F0] dark:bg-[#190810] border border-[#D8CBB8] dark:border-[#D2B06B]/25 font-mono text-xs text-[#230E18] dark:text-[#FAF6F0] placeholder-[#8C7780] focus:outline-none focus:border-[#4A1224] dark:focus:border-[#D2B06B]"
          />

          {statusMsg && (
            <p
              className={`text-xs font-medium ${
                statusMsg.type === 'success'
                  ? 'text-[#28593E] dark:text-[#84D8A7]'
                  : 'text-[#7D2430] dark:text-[#F099A4]'
              }`}
            >
              {statusMsg.text}
            </p>
          )}

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleImportSubmit}
              disabled={isProcessing}
              className="px-5 py-2.5 rounded-lg bg-[#4A1224] dark:bg-[#D2B06B] text-[#FAF6F0] dark:text-[#16080F] text-xs font-semibold hover:bg-[#5E182F] dark:hover:bg-[#E1C386] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isProcessing ? 'Validating Schema...' : 'Validate & Activate JSON'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
