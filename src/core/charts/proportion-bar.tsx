import type { Decimal } from '@/core/money';
import { cn } from '@/core/ui/cn';
import { layoutSegments } from './proportion';

export interface ProportionSegment {
  key: string;
  percent: Decimal;
  /** Token fill class, e.g. `fill-primary`. */
  className: string;
}

/**
 * A horizontal bar split into segments whose widths are the server's percentages (debt aging,
 * a worker's share). SVG geometry only, through `plotValue` (ADR-0002 addendum): the same
 * figures are always shown as text beside it, so the bar is hidden from assistive tech.
 * Segments start at the right edge (RTL reading order).
 */
export function ProportionBar({
  segments,
  track = false,
  className,
}: {
  segments: readonly ProportionSegment[];
  /** Grey track behind the segments (one share out of 100 %). */
  track?: boolean;
  className?: string;
}) {
  const rects = layoutSegments(segments);
  return (
    <svg aria-hidden="true" className={cn('block h-2 w-full', className)} preserveAspectRatio="none">
      {track && <rect width="100%" height="100%" rx="4" className="fill-surface-alt" />}
      {rects.map((r) => (
        <rect
          key={r.key}
          x={`${String(r.x)}%`}
          width={`${String(r.width)}%`}
          height="100%"
          rx="4"
          className={r.className}
        />
      ))}
    </svg>
  );
}
