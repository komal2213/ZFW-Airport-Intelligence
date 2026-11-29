import { useMemo, useState } from 'react';
import type {
  AirportCode,
  Baseline2019Summary,
  GccAirportBenchmarkRecord,
  SensitivityAnalysisMatrix,
} from '../../types/intelligence';

const V2_HUB_COLORS: Record<AirportCode, string> = {
  DXB: '#2563EB', // Cobalt Sapphire
  AUH: '#0F766E', // Deep Teal
  SHJ: '#D97706', // Burnished Amber
  RKT: '#64748B', // Architectural Slate
};

export function SensitivityCurveChart({
  matrix,
  activeWeightPct,
}: {
  matrix: SensitivityAnalysisMatrix;
  activeWeightPct: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const hubs: AirportCode[] = ['DXB', 'AUH', 'SHJ', 'RKT'];

  const width = 700;
  const height = 270;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xPos = (w: number) => padL + (w / 100) * plotW;
  const yPos = (score: number) => padT + plotH - (score / 100) * plotH;

  const activePoint =
    hoverIdx !== null ? matrix.points[hoverIdx] : matrix.points[Math.round(activeWeightPct / 5)] ?? matrix.points[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          {hubs.map((code) => (
            <span key={code} className="inline-flex items-center gap-2 font-mono text-slate-800">
              <span
                className="w-3 h-1 inline-block rounded-xs"
                style={{ backgroundColor: V2_HUB_COLORS[code] }}
              />
              {code}
            </span>
          ))}
        </div>
        {activePoint && (
          <div className="font-mono text-[11px] tabular-nums text-slate-700">
            At {activePoint.weightPct}% weight ·{' '}
            {hubs
              .map(
                (h) =>
                  `${h} #${activePoint.ranks[h] ?? '-'} (${activePoint.scores[h]?.toFixed(1) ?? 'N/A'})`
              )
              .join(' · ')}
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label={`Sensitivity curve for ${matrix.label}`}
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = yPos(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {[0, 20, 40, 60, 80, 100].map((w) => {
          const x = xPos(w);
          return (
            <text
              key={w}
              x={x}
              y={height - 12}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              {w}%
            </text>
          );
        })}

        {/* Active Weight Guide */}
        <line
          x1={xPos(activeWeightPct)}
          y1={padT}
          x2={xPos(activeWeightPct)}
          y2={padT + plotH}
          stroke="#0F172A"
          strokeWidth={1.2}
          strokeDasharray="4 3"
        />

        {/* Rank Crossover Markers */}
        {matrix.crossovers.map((ev) => (
          <line
            key={ev.weightPct}
            x1={xPos(ev.weightPct)}
            y1={padT}
            x2={xPos(ev.weightPct)}
            y2={padT + plotH}
            stroke="#BE123C"
            strokeWidth={1.4}
            strokeDasharray="2 2"
          />
        ))}

        {/* Lines for each airport */}
        {hubs.map((code) => {
          const d = matrix.points
            .map((p, idx) => {
              const s = p.scores[code];
              if (s === null || s === undefined) return '';
              return `${idx === 0 ? 'M' : 'L'} ${xPos(p.weightPct).toFixed(1)} ${yPos(s).toFixed(1)}`;
            })
            .filter(Boolean)
            .join(' ');
          if (!d) return null;
          return (
            <path
              key={code}
              d={d}
              fill="none"
              stroke={V2_HUB_COLORS[code]}
              strokeWidth={2.3}
              strokeLinecap="round"
            />
          );
        })}

        {/* Interactive vertical hover slices */}
        {matrix.points.map((p, idx) => {
          const colW = plotW / matrix.points.length;
          return (
            <rect
              key={p.weightPct}
              x={xPos(p.weightPct) - colW / 2}
              y={padT}
              width={colW}
              height={plotH}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          );
        })}
      </svg>
    </div>
  );
}

export function BaselineRecoveryChart({
  baselines,
  includeNonComparableAuh2023,
}: {
  baselines: Baseline2019Summary[];
  includeNonComparableAuh2023: boolean;
}) {
  const years = [2019, 2020, 2021, 2022, 2023, 2024];
  const width = 700;
  const height = 265;
  const padL = 52;
  const padR = 24;
  const padT = 22;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxIdx = useMemo(() => {
    let maxVal = 135;
    for (const b of baselines) {
      for (const c of b.comparisons) {
        if (!includeNonComparableAuh2023 && !c.isComparableSingleAirport) continue;
        if (c.recoveryIndex2019Eq100 !== null && c.recoveryIndex2019Eq100 > maxVal) {
          maxVal = Math.ceil(c.recoveryIndex2019Eq100 / 10) * 10;
        }
      }
    }
    return maxVal;
  }, [baselines, includeNonComparableAuh2023]);

  const xPos = (yr: number) =>
    padL + ((yr - 2019) / (years.length - 1)) * plotW;
  const yPos = (idxVal: number) => padT + plotH - (idxVal / maxIdx) * plotH;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          {baselines.map((b) => (
            <span key={b.airportCode} className="inline-flex items-center gap-2 font-mono text-slate-800">
              <span
                className="w-3 h-1 inline-block"
                style={{ backgroundColor: V2_HUB_COLORS[b.airportCode] }}
              />
              {b.airportCode}{' '}
              {!b.baselineAvailable && (
                <span className="text-rose-700">(No 2019 Data)</span>
              )}
            </span>
          ))}
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          Dashed line = 2019 Pre-Pandemic Parity (100.0)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="2019 pre-pandemic baseline recovery index chart"
      >
        {[0, 50, 100, 125].map((tick) => {
          if (tick > maxIdx) return null;
          const y = yPos(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={tick === 100 ? '#0F172A' : '#E2E8F0'}
                strokeWidth={tick === 100 ? 1.3 : 1}
                strokeDasharray={tick === 100 ? '5 3' : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {years.map((yr) => (
          <text
            key={yr}
            x={xPos(yr)}
            y={height - 12}
            textAnchor="middle"
            className="fill-slate-600 text-[10px] font-mono tabular-nums"
          >
            {yr}
          </text>
        ))}

        {baselines.map((b) => {
          if (!b.baselineAvailable) return null;
          const pts = years
            .map((yr) => {
              const row = b.comparisons.find((c) => c.year === yr);
              if (!row || row.recoveryIndex2019Eq100 === null) return null;
              if (!includeNonComparableAuh2023 && !row.isComparableSingleAirport) {
                return null;
              }
              return { yr, val: row.recoveryIndex2019Eq100, row };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);

          if (pts.length === 0) return null;
          const d = pts
            .map(
              (p, i) =>
                `${i === 0 ? 'M' : 'L'} ${xPos(p.yr).toFixed(1)} ${yPos(p.val).toFixed(1)}`
            )
            .join(' ');

          return (
            <g key={b.airportCode}>
              <path
                d={d}
                fill="none"
                stroke={V2_HUB_COLORS[b.airportCode]}
                strokeWidth={2.2}
              />
              {pts.map((p) => (
                <circle
                  key={`${b.airportCode}-${p.yr}`}
                  cx={xPos(p.yr)}
                  cy={yPos(p.val)}
                  r={4}
                  fill={p.row.dataStatus === 'estimated' ? '#FFFFFF' : V2_HUB_COLORS[b.airportCode]}
                  stroke={V2_HUB_COLORS[b.airportCode]}
                  strokeWidth={2}
                >
                  <title>
                    {`${b.airportCode} ${p.yr}: Index ${p.val} (${p.row.deltaVs2019Pct}% vs 2019)`}
                  </title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function GccBenchmarkBarChart({
  rows,
}: {
  rows: GccAirportBenchmarkRecord[];
}) {
  const maxVal = Math.max(90, ...rows.map((r) => r.totalPassengers2023Million));
  const width = 700;
  const rowH = 34;
  const padL = 225;
  const padR = 72;
  const padT = 14;
  const height = padT + rows.length * rowH + 16;
  const plotW = width - padL - padR;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      role="img"
      aria-label="GCC and Middle East 2023 Total Passenger Benchmark"
    >
      {rows.map((r, idx) => {
        const y = padT + idx * rowH;
        const barW = Math.max(4, (r.totalPassengers2023Million / maxVal) * plotW);
        const fill = r.isUaeHub
          ? V2_HUB_COLORS[(r.airportCode as AirportCode) ?? 'DXB'] ?? '#2563EB'
          : '#94A3B8';

        return (
          <g key={`${r.rank2023}-${r.airportCode}`}>
            <text
              x={padL - 10}
              y={y + 18}
              textAnchor="end"
              className="fill-slate-800 text-[11px] font-medium"
            >
              {`#${r.rank2023} ${r.airportCode} · ${r.city}`}
            </text>
            <rect
              x={padL}
              y={y + 6}
              width={barW}
              height={16}
              rx={2}
              fill={fill}
            >
              <title>{`${r.airportName}: ${r.totalPassengers2023Million}M — ${r.comparabilityFlag}`}</title>
            </rect>
            <text
              x={padL + barW + 8}
              y={y + 18}
              className="fill-slate-700 text-[11px] font-mono tabular-nums font-medium"
            >
              {`${r.totalPassengers2023Million.toFixed(2)}M`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
