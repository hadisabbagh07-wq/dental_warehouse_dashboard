import type { Decimal } from '@/core/money';
import { plotValue } from './plot';

/** Gap between segments, in % of the width. */
const GAP = 0.6;

/** x and width (in % of the bar) of each segment, laid out from the right edge. */
export function layoutSegments<T extends { percent: Decimal }>(
  segments: readonly T[],
): (T & { x: number; width: number })[] {
  const gap = segments.length > 1 ? GAP : 0;
  const result: (T & { x: number; width: number })[] = [];
  let offset = 0;
  for (const segment of segments) {
    const width = Math.max(plotValue(segment.percent) - gap, 0);
    result.push({ ...segment, x: 100 - offset - width, width });
    offset += width + gap;
  }
  return result;
}
