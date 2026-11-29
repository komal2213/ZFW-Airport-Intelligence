import { useState } from 'react';
import type {
  AirportAnnualRecord,
  AirportCode,
  Baseline2019Summary,
  GccAirportBenchmarkRecord,
  HubSummaryMetric,
  SensitivityAnalysisMatrix,
} from '../../types/intelligence';

export const V3_HUB_PALETTE: Record<AirportCode, string> = {
  DXB: '#172638', // Deep Midnight Navy
  AUH: '#4E6E66', // Muted Sage
  SHJ: '#5A435C', // Subtle Plum
  RKT: '#B18A4A', // Champagne Gold
};

export function V3HubComparisonChart({
  hubSummaries,
  annualSeries,
  selectedAirport,
}: {
  hubSummaries: HubSummaryMetric[];
  annualSeries: AirportAnnualRecord[];
  selectedAirport: AirportCode | 'ALL';
}) {
  const [hoverCode, setHoverCode] = useState<AirportCode | null>(null);

  const items = hubSummaries
    .filter((h) => selectedAirport === 'ALL' || h.airportCode === selectedAirport)
    .map((h) => {
      const latestComparableRow = [...annualSeries]
        .filter(
          (r) =>
            r.airportCode === h.airportCode &&
            r.totalPassengersMillions !== null &&
            r.isComparableSingleAirport !== false
        )
        .sort((a, b) => b.year - a.year)[0];
      const val =
        h.latestPassengersMillions ?? latestComparableRow?.totalPassengersMillions ?? null;
      const yr =
        h.latestPassengersMillions !== null
          ? h.latestYear
          : latestComparableRow?.year ?? h.latestYear;
      const isFallbackYear = h.latestPassengersMillions === null && val !== null;
      return {
        code: h.airportCode,
        value: val,
        year: yr,
        isFallbackYear,
        yoy: h.latestYoyGrowthPct,
      };
    });

  const maxVal = Math.max(100, ...items.map((i) => i.value ?? 0));
  const width = 560;
  const height = 228;
  const padL = 44;
  const padR = 20;
  const padT = 22;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const colW = plotW / Math.max(1, items.length);

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="UAE airport absolute passenger comparison"
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padT + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#EAE3D5"
                strokeWidth={0.8}
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#68707C] font-sans text-[11px] font-normal tabular-nums"
              >
                {tick}M
              </text>
            </g>
          );
        })}

        {items.map((item, idx) => {
          const cx = padL + idx * colW + colW / 2;
          const barW = Math.min(54, colW * 0.52);
          const v = item.value ?? 0;
          const barH = (v / maxVal) * plotH;
          const y = padT + plotH - barH;
          const isHovered = hoverCode === item.code;

          return (
            <g
              key={item.code}
              onMouseEnter={() => setHoverCode(item.code)}
              onMouseLeave={() => setHoverCode(null)}
              className="cursor-pointer"
            >
              {item.value !== null ? (
                <>
                  <rect
                    x={cx - barW / 2}
                    y={y}
                    width={barW}
                    height={Math.max(2, barH)}
                    rx={4}
                    fill={V3_HUB_PALETTE[item.code]}
                    opacity={isHovered ? 1 : 0.92}
                    stroke={item.isFallbackYear ? '#B18A4A' : 'none'}
                    strokeDasharray={item.isFallbackYear ? '4 2' : undefined}
                    strokeWidth={item.isFallbackYear ? 1.5 : 0}
                    className="transition-opacity duration-150"
                  />
                  <text
                    x={cx}
                    y={y - 7}
                    textAnchor="middle"
                    className="fill-[#172638] font-sans text-[11.5px] font-semibold tabular-nums"
                  >
                    {item.value.toFixed(item.value < 5 ? 2 : 1)}M
                  </text>
                </>
              ) : (
                <text
                  x={cx}
                  y={padT + plotH - 10}
                  textAnchor="middle"
                  className="fill-[#49364D]/75 font-sans text-[11px] font-medium"
                >
                  Unavailable
                </text>
              )}

              <text
                x={cx}
                y={height - 20}
                textAnchor="middle"
                className="fill-[#172638] font-heading text-[12px] font-semibold"
              >
                {item.code}
              </text>
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                className="fill-[#68707C] font-sans text-[11px] font-normal tabular-nums"
              >
                {item.isFallbackYear ? `${item.year}*` : item.year}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-[#68707C] leading-relaxed">
        *AUH uses 2022 single-airport comparable record (15.54M); 2023 includes Al Ain and 2024 is absent.
      </p>
    </div>
  );
}

export function V3GrowthTrajectoryChart({
  annualSeries,
  selectedAirport,
  strictComparability = true,
  animateDraw = false,
}: {
  annualSeries: AirportAnnualRecord[];
  selectedAirport: AirportCode | 'ALL';
  strictComparability?: boolean;
  animateDraw?: boolean;
}) {
  const hubs: AirportCode[] =
    selectedAirport === 'ALL' ? ['DXB', 'AUH', 'SHJ', 'RKT'] : [selectedAirport];
  const years = [...new Set(annualSeries.map((r) => r.year))]
    .filter((y) => y >= 2018)
    .sort((a, b) => a - b);

  const [activeYear, setActiveYear] = useState<number>(years[years.length - 1] ?? 2024);

  const width = 560;
  const height = 228;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const validVals = annualSeries
    .filter(
      (r) =>
        r.year >= 2018 &&
        r.totalPassengersMillions !== null &&
        (!strictComparability || r.isComparableSingleAirport !== false)
    )
    .map((r) => r.totalPassengersMillions as number);

  const maxY = Math.max(100, ...validVals);
  const xPos = (yr: number) => {
    const idx = years.indexOf(yr);
    if (years.length <= 1) return padL + plotW / 2;
    return padL + (idx / (years.length - 1)) * plotW;
  };
  const yPos = (val: number) => padT + plotH - (val / maxY) * plotH;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          {hubs.map((code) => (
            <span key={code} className="inline-flex items-center gap-1.5 font-medium text-[#172638]">
              <span
                className="w-2.5 h-1 inline-block rounded-xs"
                style={{ backgroundColor: V3_HUB_PALETTE[code] }}
              />
              {code}
            </span>
          ))}
        </div>
        <span className="text-[#172638]/75 font-medium tabular-nums">
          {activeYear}:{' '}
          {hubs
            .map((code) => {
              const row = annualSeries.find((r) => r.airportCode === code && r.year === activeYear);
              if (!row || row.totalPassengersMillions === null) return `${code} —`;
              if (strictComparability && row.isComparableSingleAirport === false) {
                return `${code} excl.`;
              }
              return `${code} ${row.totalPassengersMillions.toFixed(1)}M`;
            })
            .join(' · ')}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="Comparable UAE airport passenger trajectory 2018 to 2024"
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
                stroke="#EAE3D5"
                strokeWidth={0.8}
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#68707C] font-sans text-[11px] font-normal tabular-nums"
              >
                {tick}M
              </text>
            </g>
          );
        })}

        {years.map((yr) => (
          <g
            key={yr}
            onMouseEnter={() => setActiveYear(yr)}
            className="cursor-pointer"
          >
            <line
              x1={xPos(yr)}
              y1={padT}
              x2={xPos(yr)}
              y2={padT + plotH}
              stroke={activeYear === yr ? '#B18A4A' : 'transparent'}
              strokeWidth={1.1}
              strokeDasharray="2 2"
            />
            <text
              x={xPos(yr)}
              y={height - 10}
              textAnchor="middle"
              className={`font-sans text-[11px] tabular-nums ${
                activeYear === yr ? 'fill-[#172638] font-semibold' : 'fill-[#68707C] font-normal'
              }`}
            >
              {yr}
            </text>
          </g>
        ))}

        {hubs.map((code) => {
          const pts = years
            .map((yr) => {
              const r = annualSeries.find((row) => row.airportCode === code && row.year === yr);
              if (
                !r ||
                r.totalPassengersMillions === null ||
                (strictComparability && r.isComparableSingleAirport === false)
              ) {
                return null;
              }
              return { yr, val: r.totalPassengersMillions, status: r.dataStatus };
            });

          const segments: Array<Array<{ yr: number; val: number; status: string }>> = [];
          let current: Array<{ yr: number; val: number; status: string }> = [];
          for (const pt of pts) {
            if (pt) {
              current.push(pt);
            } else if (current.length > 0) {
              segments.push(current);
              current = [];
            }
          }
          if (current.length > 0) segments.push(current);

          return (
            <g key={code}>
              {segments.map((seg, sIdx) =>
                seg.length >= 2 ? (
                  <path
                    key={sIdx}
                    d={seg
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xPos(p.yr)} ${yPos(p.val)}`)
                      .join(' ')}
                    fill="none"
                    stroke={V3_HUB_PALETTE[code]}
                    strokeWidth={code === 'DXB' ? 2.5 : 2.1}
                    strokeLinecap="round"
                    className={animateDraw ? 'v3-animate-line' : undefined}
                  />
                ) : null
              )}
              {pts.map(
                (pt) =>
                  pt && (
                    <circle
                      key={`${code}-${pt.yr}`}
                      cx={xPos(pt.yr)}
                      cy={yPos(pt.val)}
                      r={activeYear === pt.yr ? 4.5 : 3.2}
                      fill={pt.status === 'estimated' ? '#FFFFFF' : V3_HUB_PALETTE[code]}
                      stroke={V3_HUB_PALETTE[code]}
                      strokeWidth={1.7}
                    />
                  )
              )}
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-[#68707C] leading-relaxed">
        Hollow marker denotes estimated record (AUH 2019); gaps mark missing or non-comparable years.
      </p>
    </div>
  );
}

export function V3GccBenchmarkChart({
  records,
}: {
  records: GccAirportBenchmarkRecord[];
}) {
  const maxVal = Math.max(95, ...records.map((r) => r.totalPassengers2023Million));

  return (
    <div className="space-y-2.5">
      {records.map((row) => {
        const pct = Math.max(4, (row.totalPassengers2023Million / maxVal) * 100);
        const isUae = row.isUaeHub;
        const isEmirateWide = row.comparabilityFlag !== 'Comparable single-airport total';
        return (
          <div key={row.rank2023} className="space-y-1">
            <div className="flex items-center justify-between text-[13px] gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold tabular-nums text-[#B18A4A] w-6 shrink-0">
                  #{row.rank2023}
                </span>
                <span className="font-heading font-semibold text-[#172638] truncate">
                  {row.airportCode}
                </span>
                <span className="text-xs text-[#68707C] truncate">{row.city}</span>
                {isUae && (
                  <span className="text-xs font-medium text-[#526F68] whitespace-nowrap">
                    · UAE
                  </span>
                )}
                {isEmirateWide && (
                  <span className="text-xs font-medium text-[#49364D] whitespace-nowrap">
                    · {row.airportCode === 'AUH' ? 'Incl. Al Ain' : 'Non-GCC Ref'}
                  </span>
                )}
              </div>
              <span className="tabular-nums font-semibold text-[#172638] shrink-0">
                {row.totalPassengers2023Million.toFixed(2)}M
              </span>
            </div>
            <div className="h-2 rounded-sm bg-[#E8DFCE] overflow-hidden">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: isUae
                    ? row.airportCode === 'DXB'
                      ? '#B18A4A'
                      : '#526F68'
                    : '#172638',
                  opacity: isEmirateWide && !isUae ? 0.65 : 0.94,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function V3BaselineRecoveryChart({
  baselines,
  animateDraw = false,
}: {
  baselines: Baseline2019Summary[];
  animateDraw?: boolean;
}) {
  const available = baselines.filter((b) => b.baselineAvailable);
  const years = [2019, 2020, 2021, 2022, 2023, 2024];

  const width = 560;
  const height = 225;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xPos = (yr: number) => padL + ((yr - 2019) / 5) * plotW;
  const yPos = (idx: number) => padT + plotH - (Math.min(140, Math.max(0, idx)) / 140) * plotH;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#172638]">
        {available.map((hub) => (
          <span key={hub.airportCode} className="inline-flex items-center gap-1.5 font-medium">
            <span
              className="w-2.5 h-1 inline-block rounded-xs"
              style={{ backgroundColor: V3_HUB_PALETTE[hub.airportCode] }}
            />
            {hub.airportCode}
          </span>
        ))}
        <span className="ml-auto text-[#526F68] font-medium tabular-nums">
          Baseline 2019 = 100.0
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label="2019 Pre-pandemic baseline recovery index"
      >
        {[0, 50, 100, 130].map((tick) => {
          const y = yPos(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={tick === 100 ? '#4E6E66' : '#EAE3D5'}
                strokeWidth={tick === 100 ? 1.2 : 0.8}
                strokeDasharray={tick === 100 ? '5 3' : '3 3'}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className={`font-sans text-[11px] tabular-nums ${
                  tick === 100 ? 'fill-[#4E6E66] font-semibold' : 'fill-[#68707C] font-normal'
                }`}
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
            y={height - 8}
            textAnchor="middle"
            className="fill-[#68707C] font-sans text-[11px] font-normal tabular-nums"
          >
            {yr}
          </text>
        ))}

        {available.map((hub) => {
          const pts = hub.comparisons
            .filter(
              (c) =>
                c.year >= 2019 &&
                c.recoveryIndex2019Eq100 !== null &&
                c.isComparableSingleAirport
            )
            .sort((a, b) => a.year - b.year);
          if (pts.length === 0) return null;
          const path = pts
            .map(
              (p, idx) =>
                `${idx === 0 ? 'M' : 'L'} ${xPos(p.year)} ${yPos(p.recoveryIndex2019Eq100 as number)}`
            )
            .join(' ');
          return (
            <g key={hub.airportCode}>
              <path
                d={path}
                fill="none"
                stroke={V3_HUB_PALETTE[hub.airportCode]}
                strokeWidth={2.3}
                strokeLinecap="round"
                className={animateDraw ? 'v3-animate-line' : undefined}
              />
              {pts.map((p) => (
                <circle
                  key={`${hub.airportCode}-${p.year}`}
                  cx={xPos(p.year)}
                  cy={yPos(p.recoveryIndex2019Eq100 as number)}
                  r={3.4}
                  fill={p.dataStatus === 'estimated' ? '#FFFFFF' : V3_HUB_PALETTE[hub.airportCode]}
                  stroke={V3_HUB_PALETTE[hub.airportCode]}
                  strokeWidth={1.7}
                />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function V3SensitivityChart({
  matrix,
  activeWeightPct,
}: {
  matrix: SensitivityAnalysisMatrix;
  activeWeightPct: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const hubs: AirportCode[] = ['DXB', 'AUH', 'SHJ', 'RKT'];

  const width = 560;
  const height = 230;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xPos = (w: number) => padL + (w / 100) * plotW;
  const yPos = (s: number) => padT + plotH - (s / 100) * plotH;

  const pt =
    hoverIdx !== null
      ? matrix.points[hoverIdx]
      : matrix.points[Math.round(activeWeightPct / 5)] ?? matrix.points[0];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          {hubs.map((code) => (
            <span key={code} className="inline-flex items-center gap-1.5 font-medium text-[#172638]">
              <span
                className="w-2.5 h-1 inline-block rounded-xs"
                style={{ backgroundColor: V3_HUB_PALETTE[code] }}
              />
              {code}
            </span>
          ))}
        </div>
        {pt && (
          <span className="text-[#172638]/75 font-medium tabular-nums">
            @{pt.weightPct}%:{' '}
            {hubs
              .map((h) => `${h} #${pt.ranks[h] ?? '-'} (${pt.scores[h]?.toFixed(0) ?? 'N/A'})`)
              .join(' · ')}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label={`Weight sensitivity curve for ${matrix.label}`}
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
                stroke="#EAE3D5"
                strokeWidth={0.8}
                strokeDasharray="3 3"
              />
              <text
                x={padL - 7}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#68707C] font-sans text-[11px] font-normal tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {[0, 20, 40, 60, 80, 100].map((w) => (
          <text
            key={w}
            x={xPos(w)}
            y={height - 10}
            textAnchor="middle"
            className="fill-[#68707C] font-sans text-[11px] font-normal tabular-nums"
          >
            {w}%
          </text>
        ))}

        <line
          x1={xPos(activeWeightPct)}
          y1={padT}
          x2={xPos(activeWeightPct)}
          y2={padT + plotH}
          stroke="#172638"
          strokeWidth={1.2}
          strokeDasharray="4 3"
        />

        {hubs.map((code) => {
          const valid = matrix.points.filter((p) => p.scores[code] !== null);
          if (valid.length === 0) return null;
          const path = valid
            .map(
              (p, i) =>
                `${i === 0 ? 'M' : 'L'} ${xPos(p.weightPct)} ${yPos(p.scores[code] as number)}`
            )
            .join(' ');
          return (
            <path
              key={code}
              d={path}
              fill="none"
              stroke={V3_HUB_PALETTE[code]}
              strokeWidth={code === 'DXB' ? 2.5 : 2.0}
              className="v3-animate-line"
            />
          );
        })}

        {matrix.points.map((p, idx) => (
          <rect
            key={p.weightPct}
            x={xPos(p.weightPct) - plotW / 44}
            y={padT}
            width={plotW / 22}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-crosshair"
          />
        ))}
      </svg>
    </div>
  );
}
