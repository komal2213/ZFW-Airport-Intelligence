import { useState } from 'react';
import { BrainCircuit, Send } from 'lucide-react';
import type {
  AggregatedMetrics,
  ZfwDatasetPayload,
} from '../../types/intelligence';
import { runStrategicAnalysis } from '../../services/intelligenceApi';
import { DataStatusIndicator } from '../ui/DataStatusIndicator';

export function RecommendationsModule({
  dataset,
  analytics,
}: {
  dataset: ZfwDatasetPayload;
  analytics: AggregatedMetrics;
}) {
  const [imgError, setImgError] = useState(false);
  const [query, setQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    analysis: string;
    modelUsed: string;
    thinkingLevel: string;
    isDemoMode: boolean;
    referenceYear: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const presetPrompts = [
    'Compare DXB vs. AUH Terminal A for ZFW flagship vs. boutique entry given current data gaps.',
    'How should missing 2025 SHJ figures and transit double-counting affect ZFW Phase 1 gating?',
    'Evaluate GCC gifting corridors versus European watchmaking corridors under current completeness.',
  ];

  const handleAnalyze = async (promptText?: string) => {
    const target = (promptText ?? query).trim();
    if (target.length < 4) return;
    if (promptText) setQuery(promptText);
    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await runStrategicAnalysis({
        query: target,
        focusModule: 'recommendations',
      });
      setAnalysisResult(res);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to complete strategic inquiry.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
              Evidence-Gated Expansion Roadmap for ZFW
            </h2>
            <p className="mt-1.5 text-xs text-[#5C444E] dark:text-[#D8CBB8] leading-relaxed max-w-2xl">
              Recommendations below link retail format hypotheses to verified data prerequisites. No financial forecasts, conversion assumptions, or revenue projections are fabricated where empirical spend data is absent.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            {dataset.recommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-5 rounded-xl bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/20 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#967231] dark:text-[#D2B06B]">
                    <span>{rec.priorityPhase}</span>
                    <span>{rec.hubScope}</span>
                  </div>
                  <h3 className="mt-1.5 font-editorial text-xl font-semibold text-[#230E18] dark:text-[#FAF6F0] leading-snug">
                    {rec.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#4A2E39] dark:text-[#D8CBB8] leading-relaxed">
                    {rec.rationale}
                  </p>
                </div>

                <div className="space-y-2 pt-3 border-t border-[#E4D8CA] dark:border-[#D2B06B]/15 text-xs">
                  <div>
                    <span className="font-semibold text-[#230E18] dark:text-[#D2B06B]">
                      Format:{' '}
                    </span>
                    <span className="text-[#4A2E39] dark:text-[#FAF6F0]">
                      {rec.retailFormat}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#230E18] dark:text-[#D2B06B]">
                      Data Dependency:{' '}
                    </span>
                    <span className="text-[#5C444E] dark:text-[#C9B7A2]">
                      {rec.evidenceDependencies}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#4A1224] dark:text-[#D4949F]">
                      Gating Rule:{' '}
                    </span>
                    <span className="text-[#4A2E39] dark:text-[#D8CBB8]">
                      {rec.gatingCondition}
                    </span>
                  </div>
                  <div className="pt-1">
                    <DataStatusIndicator status={rec.dataStatus} compact />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#230E18] dark:bg-[#19070F]/90 text-[#FAF6F0] rounded-xl overflow-hidden border border-[#3B1928] dark:border-[#D2B06B]/30 flex flex-col justify-between">
          <div className="h-52 bg-[#16080F] relative overflow-hidden">
            {!imgError ? (
              <img
                src="/src/assets/images/zfw_horology_detail_1795719828354.jpg"
                alt="Zafeer Fine Jewellery and champagne gold timepiece presentation"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#230E18] to-[#4A1224] flex items-center justify-center p-6 text-center text-[#D2B06B]">
                <span className="font-editorial text-lg">
                  ZFW High-Jewellery &amp; Horology Format Matrix
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#230E18] via-[#230E18]/25 to-transparent" />
          </div>

          <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="font-editorial text-2xl font-semibold text-[#FAF6F0]">
                Retail Format Alignment
              </h3>
              <p className="mt-2 text-xs text-[#D8CBB8] leading-relaxed">
                Fine jewellery and mechanical watchmaking require consultation time and privacy. High-throughput LCC terminals favor modular vitrines, whereas long-haul hub concourses support salon seating.
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#3B1928] dark:border-[#D2B06B]/20 text-xs">
              <div className="flex justify-between">
                <span className="text-[#D8CBB8]">Active Reference Year</span>
                <span className="font-mono text-[#D2B06B] tabular-nums">
                  {analytics.referenceYear}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#D8CBB8]">Completeness Score</span>
                <span className="font-mono text-[#D2B06B] tabular-nums">
                  {analytics.dataQuality.completenessRatioPct.toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#D8CBB8]">Dataset Mode</span>
                <span className="font-mono text-[#D4949F]">
                  {dataset.datasetMeta.isDemoMode ? 'DEMO PLACEHOLDER' : 'CUSTOM / VERIFIED'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="w-5 h-5 text-[#4A1224] dark:text-[#D2B06B]" />
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                Executive Strategic Inquiry Desk (High-Reasoning Mode)
              </h2>
              <p className="text-xs text-[#6B535D] dark:text-[#D8CBB8]">
                Synthesizes complex multi-hub comparisons strictly grounded in the currently active dataset
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-[#6B535D] dark:text-[#D2B06B]">
            Thinking Depth: HIGH · Grounded Context Only
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {presetPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handleAnalyze(p)}
              disabled={isAnalyzing}
              className="text-left text-xs px-3 py-1.5 rounded-lg bg-[#FAF6F0] dark:bg-[#190810]/70 border border-[#E4D8CA] dark:border-[#D2B06B]/25 text-[#4A2E39] dark:text-[#D8CBB8] hover:border-[#4A1224] dark:hover:border-[#D2B06B] hover:text-[#230E18] dark:hover:text-[#FAF6F0] transition-colors cursor-pointer disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAnalyze();
            }}
            placeholder="Ask a complex expansion or methodology question grounded in the active dataset..."
            aria-label="Strategic inquiry prompt"
            className="flex-1 px-4 py-2.5 rounded-lg bg-[#FAF6F0] dark:bg-[#190810] border border-[#D8CBB8] dark:border-[#D2B06B]/30 text-xs text-[#230E18] dark:text-[#FAF6F0] placeholder-[#8C7780] focus:outline-none focus:border-[#4A1224] dark:focus:border-[#D2B06B]"
          />
          <button
            type="button"
            onClick={() => handleAnalyze()}
            disabled={isAnalyzing || query.trim().length < 4}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#4A1224] dark:bg-[#D2B06B] text-[#FAF6F0] dark:text-[#16080F] text-xs font-semibold hover:bg-[#5E182F] dark:hover:bg-[#E1C386] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isAnalyzing ? 'Synthesizing...' : 'Run Strategic Brief'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 p-4 rounded-lg bg-[#F9ECEE] dark:bg-[#4A1224] border border-[#D9B0B6] dark:border-[#D4949F]/40 text-xs text-[#7D2430] dark:text-[#FAF6F0]">
            {errorMsg}
          </div>
        )}

        {analysisResult && (
          <div className="mt-5 p-5 rounded-xl bg-[#FAF6F0] dark:bg-[#190810]/85 border border-[#E4D8CA] dark:border-[#D2B06B]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4D8CA] dark:border-[#D2B06B]/20 text-[11px] font-mono text-[#6B535D] dark:text-[#D2B06B]">
              <span>
                Synthesis Brief · Ref Year {analysisResult.referenceYear} ·{' '}
                {analysisResult.isDemoMode
                  ? 'GROUNDED IN DEMO PLACEHOLDER DATA'
                  : 'GROUNDED IN ACTIVE DATASET'}
              </span>
              <span>
                {analysisResult.modelUsed} · Thinking: {analysisResult.thinkingLevel}
              </span>
            </div>
            <div className="text-xs leading-relaxed text-[#230E18] dark:text-[#FAF6F0] whitespace-pre-wrap">
              {analysisResult.analysis}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export function MethodologyModule({
  dataset,
}: {
  dataset: ZfwDatasetPayload;
}) {
  return (
    <div className="space-y-6">
      <section className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6">
        <h2 className="font-editorial text-2xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
          Academic BI Methodology, Assumptions &amp; Structural Limitations
        </h2>
        <p className="mt-1.5 text-xs text-[#5C444E] dark:text-[#D8CBB8] leading-relaxed max-w-3xl">
          Designed for transparent Business Intelligence assessment. Every visual transformation and server-side aggregation adheres to strict non-fabrication principles.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6">
        {dataset.methodologyNotes.map((section, idx) => (
          <section
            key={section.id}
            className="bg-[#FFFDF9] dark:bg-[#230D17]/80 dark:backdrop-blur-md border border-[#E4D8CA] dark:border-[#D2B06B]/25 rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-editorial text-xl font-semibold text-[#230E18] dark:text-[#FAF6F0]">
                {String(idx + 1).padStart(2, '0')}. {section.title}
              </h3>
              <span className="font-mono text-[11px] text-[#967231] dark:text-[#D2B06B]">
                Governance Standard
              </span>
            </div>

            <p className="text-xs text-[#4A2E39] dark:text-[#D8CBB8] leading-relaxed">
              {section.summary}
            </p>

            {section.formulaOrRule && (
              <div className="p-3.5 rounded-lg bg-[#FAF6F0] dark:bg-[#190810] border border-[#E4D8CA] dark:border-[#D2B06B]/25 font-mono text-xs text-[#4A1224] dark:text-[#D2B06B] overflow-x-auto">
                {section.formulaOrRule}
              </div>
            )}

            <ul className="space-y-2 pt-2 border-t border-[#EFE7DC] dark:border-[#D2B06B]/15">
              {section.points.map((pt, i) => (
                <li
                  key={i}
                  className="text-xs text-[#4A2E39] dark:text-[#D8CBB8] leading-relaxed flex items-start gap-2.5"
                >
                  <span className="font-mono text-[#967231] dark:text-[#D2B06B] mt-0.5">
                    •
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
