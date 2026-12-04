type SegmentKey = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

const DIGIT_SEGMENTS: Record<string, readonly SegmentKey[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'd', 'c'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
  '-': ['g'],
};

const SEGMENT_RECTS: Record<
  SegmentKey,
  { x: number; y: number; width: number; height: number }
> = {
  a: { x: 3, y: 1.5, width: 8, height: 2 },
  b: { x: 10.5, y: 3.3, width: 2, height: 7.1 },
  c: { x: 10.5, y: 11.6, width: 2, height: 7.1 },
  d: { x: 3, y: 18.5, width: 8, height: 2 },
  e: { x: 1.5, y: 11.6, width: 2, height: 7.1 },
  f: { x: 1.5, y: 3.3, width: 2, height: 7.1 },
  g: { x: 3, y: 10, width: 8, height: 2 },
};

function SevenSegmentGlyph({
  char,
  dimmed = false,
}: {
  char: string;
  dimmed?: boolean;
}) {
  const activeSegments = DIGIT_SEGMENTS[char] ?? DIGIT_SEGMENTS['0'];

  return (
    <svg
      viewBox="0 0 14 22"
      className={`w-[12px] h-[19px] max-[640px]:w-[10px] max-[640px]:h-[16px] ${
        dimmed ? 'text-white/55' : 'text-white'
      }`}
      aria-hidden="true"
    >
      {activeSegments.map((segment) => {
        const rect = SEGMENT_RECTS[segment];
        return (
          <rect
            key={segment}
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            rx={0.25}
            fill="currentColor"
          />
        );
      })}
    </svg>
  );
}

export interface VisitorCounterProps {
  count: number | null;
  loading?: boolean;
  className?: string;
}

/**
 * Retro seven-segment hit counter badge displaying total site visitors.
 */
export default function VisitorCounter({
  count,
  loading = false,
  className,
}: VisitorCounterProps) {
  const isPending = loading && count === null;
  const resolvedCount =
    typeof count === 'number' && Number.isFinite(count) && count >= 0
      ? Math.floor(count)
      : 0;
  const digits = isPending ? ['-'] : String(resolvedCount).split('');
  const ariaLabel = isPending
    ? 'Loading visitor count'
    : `${resolvedCount} visitors`;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      title={isPending ? undefined : `${resolvedCount} visitors`}
      className={`inline-flex items-center gap-2.5 select-none ${className ?? ''}`}
    >
      <div
        className="inline-flex items-stretch border border-[#56595f] rounded-[2px] overflow-hidden bg-[#37393c] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] divide-x divide-[#56595f]"
        aria-hidden="true"
      >
        {digits.map((digit, index) => (
          <span
            key={`${index}-${digit}`}
            className="w-[18px] h-[25px] max-[640px]:w-[16px] max-[640px]:h-[22px] flex items-center justify-center bg-[linear-gradient(180deg,#444649_0%,#333538_100%)]"
          >
            <SevenSegmentGlyph char={digit} dimmed={isPending} />
          </span>
        ))}
      </div>

      <span
        className="font-mono text-[14px] leading-none tracking-[0.04em] text-grey max-[640px]:text-[13px]"
        aria-hidden="true"
      >
        visitors
      </span>
    </div>
  );
}
