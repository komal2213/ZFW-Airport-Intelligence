import { CheckCircle2, Clock, Diamond, MinusCircle } from 'lucide-react';
import type { DataStatus } from '../../types/intelligence';

interface DataStatusIndicatorProps {
  status: DataStatus;
  year?: number | string;
  source?: string;
  compact?: boolean;
}

const STATUS_META: Record<
  DataStatus,
  {
    label: string;
    textColor: string;
    borderColor: string;
    icon: typeof Diamond;
  }
> = {
  demo: {
    label: 'DEMO DATA',
    textColor: 'text-[#874752] dark:text-[#D4949F]',
    borderColor: 'border-[#D9B6BC] dark:border-[#D4949F]/40',
    icon: Diamond,
  },
  verified: {
    label: 'VERIFIED',
    textColor: 'text-[#28593E] dark:text-[#84D8A7]',
    borderColor: 'border-[#B6D4C2] dark:border-[#84D8A7]/40',
    icon: CheckCircle2,
  },
  estimated: {
    label: 'ESTIMATED',
    textColor: 'text-[#8C6520] dark:text-[#D2B06B]',
    borderColor: 'border-[#DEC79B] dark:border-[#D2B06B]/40',
    icon: Clock,
  },
  missing: {
    label: 'MISSING',
    textColor: 'text-[#7D2430] dark:text-[#F099A4]',
    borderColor: 'border-[#D9B0B6] dark:border-[#F099A4]/40',
    icon: MinusCircle,
  },
};

export function DataStatusIndicator({
  status,
  year,
  source,
  compact = false,
}: DataStatusIndicatorProps) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wide whitespace-nowrap shrink-0 ${meta.textColor}`}
      title={source}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
      <span className="font-medium">{meta.label}</span>
      {!compact && year !== undefined && (
        <>
          <span aria-hidden="true" className="text-[#9E8B7B] dark:text-[#B79FA6]">
            ·
          </span>
          <span className="text-[#5C444E] dark:text-[#D8CBB8] tabular-nums">{year}</span>
        </>
      )}
    </span>
  );
}

export function ProvenanceLine({
  status,
  source,
  year,
}: {
  status: DataStatus;
  source: string;
  year?: number | string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#6B535D] dark:text-[#D8CBB8]">
      <DataStatusIndicator status={status} compact />
      {year !== undefined && (
        <>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[#4A1224] dark:text-[#D2B06B]">{year}</span>
        </>
      )}
      <span aria-hidden="true">·</span>
      <span className="truncate max-w-[380px]" title={source}>
        {source}
      </span>
    </div>
  );
}
