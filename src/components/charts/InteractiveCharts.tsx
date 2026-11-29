import { useMemo, useState } from 'react';
import type {
  AirportAnnualRecord,
  AirportCode,
  DestinationMarketRecord,
} from '../../types/intelligence';

const HUB_COLORS: Record<AirportCode, string> = {
  DXB: '#D2B06B',
  AUH: '#8D2847',
  SHJ: '#D4949F',
  RKT: '#64748B',
};

interface HubVolumeChartProps {
  series: AirportAnnualRecord[];
  selectedAirport: 'ALL' | AirportCode;
  onSelectAirport?: (code: AirportCode) => void;
}

export function HubVolumeBarChart({
  series,
  selectedAirport,
  onSelectAirport,
}: HubVolumeChartProps) {
  const [hovered, setHovered] = useState<AirportAnnualRecord | null>(null);

  const years = useMemo(
    () => [...new Set(series.map((r) => r.year))].sort((a, b) => a - b),
    [series]
  );

  const hubs: AirportCode[] =
    selectedAirport === 'ALL' ? ['DXB', 'AUH', 'SHJ', 'RKT'] : [selectedAirport];

  const maxVal = useMemo(() => {
    const vals = series
      .filter((r) => hubs.includes(r.airportCode))
      .map((r) => r.totalPassengersMillions ?? 0);
    return Math.max(10, Math.ceil(Math.max(...vals, 20) / 10) * 10);
  }, [series, hubs]);

  const width = 680;
  const height = 290;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const groupWidth = years.length > 0 ? plotW / years.length : plotW;
  const barWidth = Math.min(28, (groupWidth * 0.68) / hubs.length);

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));

  return (
    <div className="relative w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-5 text-xs text-[#4A2E39] dark:text-[#FAF6F0]">
          {hubs.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onSelectAirport?.(code)}
              className="inline-flex items-center gap-2 hover:text-[#230E18] dark:hover:text-[#D2B06B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span
                className="w-3 h-3 rounded-[2px] inline-block"
                style={{ backgroundColor: HUB_COLORS[code] }}
              />
              <span className="font-mono font-medium">{code}</span>
            </button>
          ))}
          <span className="inline-flex items-center gap-1.5 text-[#7D2430] dark:text-[#D4949F]">
            <span className="w-3 h-3 rounded-[2px] border border-dashed border-[#874752] dark:border-[#D4949F] bg-[#F5E8EA] dark:bg-[#4A1224]/50 inline-block" />
            <span className="font-mono text-[11px]">Missing / Null</span>
          </span>
        </div>

        <div className="font-mono text-[11px] text-[#6B535D] dark:text-[#D8CBB8] tabular-nums min-h-[18px]">
          {hovered ? (
            <span>
              {hovered.airportCode} ({hovered.year}):{' '}
              <strong className="text-[#230E18] dark:text-[#D2B06B]">
                {hovered.totalPassengersMillions !== null
                  ? `${hovered.totalPassengersMillions.toFixed(1)}M pax`
                  : 'MISSING'}
              </strong>{' '}
              · {hovered.dataStatus.toUpperCase()}
            </span>
          ) : (
            <span>Hover bar for volume &amp; provenance</span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Annual passenger volume comparison across UAE hubs"
      >
        <defs>
          <pattern
            id="zfw-missing-hatch"
            width="6"
            height="6"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="#B5707B" strokeWidth="1.5" />
          </pattern>
        </defs>

        {gridTicks.map((tick) => {
          const y = padT + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                className="stroke-[#E4D8CA] dark:stroke-[#D2B06B]/20"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#6B535D] dark:fill-[#D8CBB8] text-[11px] font-mono tabular-nums"
              >
                {tick}M
              </text>
            </g>
          );
        })}

        {years.map((yr, yi) => {
          const groupStartX = padL + yi * groupWidth;
          const totalBarsW = hubs.length * barWidth + (hubs.length - 1) * 6;
          const offsetStart = groupStartX + (groupWidth - totalBarsW) / 2;

          return (
            <g key={yr}>
              {hubs.map((code, hi) => {
                const record = series.find(
                  (r) => r.year === yr && r.airportCode === code
                );
                const x = offsetStart + hi * (barWidth + 6);
                const val = record?.totalPassengersMillions ?? null;

                if (!record || val === null) {
                  const placeholderH = 22;
                  const y = padT + plotH - placeholderH;
                  return (
                    <g
                      key={code}
                      onMouseEnter={() =>
                        setHovered(
                          record ?? {
                            airportCode: code,
                            year: yr,
                            totalPassengersMillions: null,
                            internationalSharePct: null,
                            transitSharePct: null,
                            yoyGrowthPct: null,
                            dataStatus: 'missing',
                            source: 'MISSING',
                            confidenceNote: 'No record',
                          }
                        )
                      }
                      onMouseLeave={() => setHovered(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={placeholderH}
                        rx={2}
                        fill="url(#zfw-missing-hatch)"
                        stroke="#B5707B"
                        strokeDasharray="3 2"
                      />
                      <text
                        x={x + barWidth / 2}
                        y={y - 5}
                        textAnchor="middle"
                        className="fill-[#874752] text-[9px] font-mono"
                      >
                        N/A
                      </text>
                    </g>
                  );
                }

                const barH = Math.max(2, (val / maxVal) * plotH);
                const y = padT + plotH - barH;
                const isEstimated = record.dataStatus === 'estimated';
                const isHovered =
                  hovered?.airportCode === code && hovered?.year === yr;

                return (
                  <g
                    key={code}
                    onMouseEnter={() => setHovered(record)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelectAirport?.(code)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barH}
                      rx={2}
                      fill={HUB_COLORS[code]}
                      fillOpacity={isEstimated ? 0.65 : isHovered ? 1 : 0.92}
                      stroke={isEstimated ? '#230E18' : 'none'}
                      strokeDasharray={isEstimated ? '3 2' : undefined}
                    />
                    {isHovered && (
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        className="fill-[#230E18] dark:fill-[#FAF6F0] text-[10px] font-mono font-semibold tabular-nums"
                      >
                        {val.toFixed(1)}
                      </text>
                    )}
                  </g>
                );
              })}

              <text
                x={groupStartX + groupWidth / 2}
                y={height - 14}
                textAnchor="middle"
                className="fill-[#4A2E39] dark:fill-[#FAF6F0] text-[11px] font-mono tabular-nums"
              >
                {yr}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface YoYGrowthChartProps {
  series: AirportAnnualRecord[];
  selectedAirport: 'ALL' | AirportCode;
  excludeRecoverySpike?: boolean;
}

export function YoYGrowthTrajectoryChart({
  series,
  selectedAirport,
  excludeRecoverySpike = false,
}: YoYGrowthChartProps) {
  const [hovered, setHovered] = useState<AirportAnnualRecord | null>(null);

  const years = useMemo(() => {
    const allYears = [...new Set(series.map((r) => r.year))].sort((a, b) => a - b);
    const filtered = allYears.filter((yr) => (excludeRecoverySpike ? yr >= 2023 : yr >= 2022));
    return filtered.length > 0 ? filtered : allYears;
  }, [series, excludeRecoverySpike]);

  const hubs: AirportCode[] =
    selectedAirport === 'ALL' ? ['DXB', 'AUH', 'SHJ', 'RKT'] : [selectedAirport];

  const { minVal, maxVal } = useMemo(() => {
    const vals = series
      .filter((r) => hubs.includes(r.airportCode) && years.includes(r.year))
      .map((r) => r.yoyGrowthPct)
      .filter((v): v is number => v !== null);
    const rawMax = Math.max(...vals, 10);
    const rawMin = Math.min(...vals, 0);
    return {
      minVal: rawMin < 0 ? Math.floor(rawMin / 10) * 10 : 0,
      maxVal: Math.ceil(rawMax / 10) * 10,
    };
  }, [series, hubs, years]);

  const width = 680;
  const height = 285;
  const padL = 54;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const span = Math.max(10, maxVal - minVal);

  const getX = (idx: number) =>
    years.length <= 1 ? padL + plotW / 2 : padL + (idx / (years.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - ((val - minVal) / span) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(minVal + span * t));

  return (
    <div className="relative w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-5 text-xs text-[#4A2E39] dark:text-[#FAF6F0]">
          {hubs.map((code) => (
            <span key={code} className="inline-flex items-center gap-2">
              <span
                className="w-4 h-0.5 inline-block"
                style={{ backgroundColor: HUB_COLORS[code] }}
              />
              <span className="font-mono font-medium">{code}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-2 text-[#6B535D] dark:text-[#D8CBB8] text-[11px]">
            <span className="w-4 border-t border-dashed border-[#4A2E39] dark:border-[#D2B06B] inline-block" />
            <span>Estimated</span>
          </span>
        </div>

        <div className="font-mono text-[11px] text-[#6B535D] dark:text-[#D8CBB8] tabular-nums min-h-[18px]">
          {hovered ? (
            <span>
              {hovered.airportCode} ({hovered.year}):{' '}
              <strong className="text-[#230E18] dark:text-[#D2B06B]">
                {hovered.yoyGrowthPct !== null
                  ? `${hovered.yoyGrowthPct > 0 ? '+' : ''}${hovered.yoyGrowthPct.toFixed(1)}% YoY`
                  : 'MISSING / N/A'}
              </strong>{' '}
              · {hovered.dataStatus.toUpperCase()}
            </span>
          ) : (
            <span>Broken lines denote missing data (no synthetic interpolation)</span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Year on year passenger growth trajectory"
      >
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                className={
                  tick === 0
                    ? 'stroke-[#C9B7A2] dark:stroke-[#D2B06B]/40'
                    : 'stroke-[#E4D8CA] dark:stroke-[#D2B06B]/18'
                }
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#6B535D] dark:fill-[#D8CBB8] text-[11px] font-mono tabular-nums"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {years.map((yr, idx) => (
          <text
            key={yr}
            x={getX(idx)}
            y={height - 12}
            textAnchor="middle"
            className="fill-[#4A2E39] dark:fill-[#FAF6F0] text-[11px] font-mono tabular-nums"
          >
            {yr}
          </text>
        ))}

        {hubs.map((code) => {
          const pts = years.map((yr, idx) => {
            const rec = series.find((r) => r.airportCode === code && r.year === yr) ?? null;
            return { yr, idx, rec };
          });

          // Draw contiguous non-null segments only (break lines on missing values)
          const segments: Array<{
            x1: number;
            y1: number;
            x2: number;
            y2: number;
            dashed: boolean;
          }> = [];

          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            if (
              a.rec &&
              b.rec &&
              a.rec.yoyGrowthPct !== null &&
              b.rec.yoyGrowthPct !== null
            ) {
              segments.push({
                x1: getX(a.idx),
                y1: getY(a.rec.yoyGrowthPct),
                x2: getX(b.idx),
                y2: getY(b.rec.yoyGrowthPct),
                dashed:
                  a.rec.dataStatus === 'estimated' || b.rec.dataStatus === 'estimated',
              });
            }
          }

          return (
            <g key={code}>
              {segments.map((seg, si) => (
                <line
                  key={si}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={HUB_COLORS[code]}
                  strokeWidth={2.25}
                  strokeDasharray={seg.dashed ? '5 4' : undefined}
                />
              ))}

              {pts.map(({ yr, idx, rec }) => {
                const cx = getX(idx);
                if (!rec || rec.yoyGrowthPct === null) {
                  return (
                    <g
                      key={yr}
                      onMouseEnter={() =>
                        setHovered(
                          rec ?? {
                            airportCode: code,
                            year: yr,
                            totalPassengersMillions: null,
                            internationalSharePct: null,
                            transitSharePct: null,
                            yoyGrowthPct: null,
                            dataStatus: 'missing',
                            source: 'MISSING',
                            confidenceNote: 'Missing YoY data',
                          }
                        )
                      }
                      onMouseLeave={() => setHovered(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={getY(0)}
                        r={4.5}
                        fill="#FAF6F0"
                        stroke={HUB_COLORS[code]}
                        strokeWidth={1.5}
                        strokeDasharray="2 2"
                      />
                    </g>
                  );
                }

                const cy = getY(rec.yoyGrowthPct);
                const isEst = rec.dataStatus === 'estimated';
                const isHov = hovered?.airportCode === code && hovered?.year === yr;

                return (
                  <g
                    key={yr}
                    onMouseEnter={() => setHovered(rec)}
                    onMouseLeave={() => setHovered(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHov ? 6 : 4.5}
                      fill={isEst ? '#FAF6F0' : HUB_COLORS[code]}
                      stroke={HUB_COLORS[code]}
                      strokeWidth={2}
                    />
                    {isHov && (
                      <text
                        x={cx}
                        y={cy - 10}
                        textAnchor="middle"
                        className="fill-[#230E18] text-[10px] font-mono font-semibold tabular-nums"
                      >
                        +{rec.yoyGrowthPct.toFixed(1)}%
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface DestinationQuadrantProps {
  markets: DestinationMarketRecord[];
  selectedCountryCode: string | null;
  onSelectCountry: (country: DestinationMarketRecord) => void;
}

export function DestinationQuadrantChart({
  markets,
  selectedCountryCode,
  onSelectCountry,
}: DestinationQuadrantProps) {
  const [hovered, setHovered] = useState<DestinationMarketRecord | null>(null);

  const plottable = useMemo(
    () =>
      markets.filter(
        (m) => m.totalPaxThousands !== null && m.yoyGrowthPct !== null
      ),
    [markets]
  );

  const maxPax = Math.max(
    1500,
    ...plottable.map((m) => m.totalPaxThousands ?? 0)
  );
  const maxGrowth = Math.max(
    20,
    ...plottable.map((m) => m.yoyGrowthPct ?? 0)
  );
  const minGrowth = Math.min(0, ...plottable.map((m) => m.yoyGrowthPct ?? 0));

  const width = 640;
  const height = 295;
  const padL = 56;
  const padR = 26;
  const padT = 22;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (pax: number) => padL + (pax / (maxPax * 1.08)) * plotW;
  const getY = (growth: number) =>
    padT +
    plotH -
    ((growth - minGrowth) / Math.max(10, maxGrowth * 1.12 - minGrowth)) * plotH;

  const avgPax =
    plottable.length > 0
      ? plottable.reduce((s, m) => s + (m.totalPaxThousands ?? 0), 0) /
        plottable.length
      : 2000;
  const avgGrowth =
    plottable.length > 0
      ? plottable.reduce((s, m) => s + (m.yoyGrowthPct ?? 0), 0) /
        plottable.length
      : 10;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-5 text-xs text-[#4A2E39] dark:text-[#FAF6F0]">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#D2B06B] inline-block" />
            <span>GCC Corridor</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#8D2847] inline-block" />
            <span>International Corridor</span>
          </span>
        </div>
        <div className="font-mono text-[11px] text-[#6B535D] dark:text-[#D8CBB8] tabular-nums">
          {hovered ? (
            <span>
              {hovered.countryName}:{' '}
              <strong className="text-[#230E18] dark:text-[#D2B06B]">
                {((hovered.totalPaxThousands ?? 0) / 1000).toFixed(2)}M pax
              </strong>{' '}
              · +{hovered.yoyGrowthPct?.toFixed(1)}% YoY
            </span>
          ) : (
            <span>Click any market node to open hub-split dossier</span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Destination corridor volume versus growth quadrant"
      >
        <line
          x1={getX(avgPax)}
          y1={padT}
          x2={getX(avgPax)}
          y2={padT + plotH}
          className="stroke-[#D8CBB8] dark:stroke-[#D2B06B]/25"
          strokeDasharray="4 4"
        />
        <line
          x1={padL}
          y1={getY(avgGrowth)}
          x2={width - padR}
          y2={getY(avgGrowth)}
          className="stroke-[#D8CBB8] dark:stroke-[#D2B06B]/25"
          strokeDasharray="4 4"
        />

        <line
          x1={padL}
          y1={padT + plotH}
          x2={width - padR}
          y2={padT + plotH}
          className="stroke-[#C9B7A2] dark:stroke-[#D2B06B]/40"
        />
        <line
          x1={padL}
          y1={padT}
          x2={padL}
          y2={padT + plotH}
          className="stroke-[#C9B7A2] dark:stroke-[#D2B06B]/40"
        />

        <text
          x={padL + plotW / 2}
          y={height - 8}
          textAnchor="middle"
          className="fill-[#6B535D] dark:fill-[#D8CBB8] text-[11px] font-mono"
        >
          Corridor Volume (Thousands of Passengers)
        </text>
        <text
          x={14}
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${padT + plotH / 2})`}
          className="fill-[#6B535D] dark:fill-[#D8CBB8] text-[11px] font-mono"
        >
          YoY Growth (%)
        </text>

        {[0, 0.5, 1].map((t) => {
          const val = Math.round((maxPax * 1.08 * t) / 100) * 100;
          const x = getX(val);
          return (
            <text
              key={t}
              x={x}
              y={padT + plotH + 16}
              textAnchor="middle"
              className="fill-[#6B535D] dark:fill-[#D8CBB8] text-[10px] font-mono tabular-nums"
            >
              {val.toLocaleString()}k
            </text>
          );
        })}

        {[0, 0.5, 1].map((t) => {
          const g = Math.round(
            minGrowth + (maxGrowth * 1.12 - minGrowth) * t
          );
          const y = getY(g);
          return (
            <text
              key={t}
              x={padL - 8}
              y={y + 3}
              textAnchor="end"
              className="fill-[#6B535D] dark:fill-[#D8CBB8] text-[10px] font-mono tabular-nums"
            >
              {g}%
            </text>
          );
        })}

        {plottable.map((m) => {
          const cx = getX(m.totalPaxThousands ?? 0);
          const cy = getY(m.yoyGrowthPct ?? 0);
          const isSelected = selectedCountryCode === m.countryCode;
          const isHovered = hovered?.countryCode === m.countryCode;
          const color = m.tier === 'GCC' ? '#D2B06B' : '#8D2847';

          return (
            <g
              key={`${m.countryCode}-${m.year}`}
              onMouseEnter={() => setHovered(m)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectCountry(m)}
              className="cursor-pointer"
            >
              <circle
                cx={cx}
                cy={cy}
                r={isSelected || isHovered ? 9 : 6.5}
                fill={color}
                fillOpacity={m.dataStatus === 'estimated' ? 0.65 : 0.92}
                stroke={isSelected ? '#FAF6F0' : '#D2B06B'}
                strokeWidth={isSelected ? 2.5 : 1}
              />
              <text
                x={cx + 10}
                y={cy + 3}
                className="fill-[#230E18] dark:fill-[#FAF6F0] text-[10px] font-mono font-medium"
              >
                {m.countryCode}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
