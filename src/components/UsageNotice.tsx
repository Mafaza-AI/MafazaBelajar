import type { TokenUsage } from '../types';

interface UsageNoticeProps {
  usage?: TokenUsage | null;
  label?: string;
  className?: string;
}

function formatInt(value: number): string {
  return value.toLocaleString('id-ID');
}

function formatSeconds(ms: number): string {
  const sec = ms / 1000;
  return `${sec.toLocaleString('id-ID', {
    minimumFractionDigits: sec < 10 ? 1 : 0,
    maximumFractionDigits: 1,
  })} dtk`;
}

export function UsageNotice({
  usage,
  label = 'Pemakaian eksekusi',
  className = '',
}: UsageNoticeProps) {
  if (!usage || usage.totalTokens <= 0) {
    return null;
  }

  return (
    <p
      className={`font-mono text-[11px] leading-relaxed text-zinc-500 tabular-nums ${className}`}
    >
      <span className="font-sans font-medium text-zinc-600">{label}:</span>{' '}
      <span>{formatInt(usage.inputTokens)} token input</span>
      <span aria-hidden="true" className="mx-1.5">·</span>
      <span>{formatInt(usage.outputTokens)} token output</span>
      {typeof usage.thoughtTokens === 'number' && usage.thoughtTokens > 0 && (
        <>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{formatInt(usage.thoughtTokens)} token penalaran</span>
        </>
      )}
      <span aria-hidden="true" className="mx-1.5">·</span>
      <span className="font-semibold text-zinc-800">
        {formatInt(usage.totalTokens)} total token
      </span>
      {typeof usage.durationMs === 'number' && usage.durationMs > 0 && (
        <>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{formatSeconds(usage.durationMs)}</span>
        </>
      )}
    </p>
  );
}
