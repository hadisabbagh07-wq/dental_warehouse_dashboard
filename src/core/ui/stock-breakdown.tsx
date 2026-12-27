import { ar } from '@/core/i18n/ar';
import { cn } from './cn';

/**
 * Proposed v15 `stock_breakdown` as the server sends it, biggest unit first:
 * "كرتونة: 1، علبة: 4". Nothing when the product has no units. Display only, no maths.
 */
export function StockBreakdown({
  parts,
  className,
}: {
  parts: readonly { name: string; qty: number }[];
  className?: string;
}) {
  if (parts.length === 0) return null;
  return (
    <span className={cn('text-sm font-normal text-muted tabular-nums', className)}>
      <span className="sr-only">{ar.units.breakdownLabel}</span>
      {parts.map((part) => ar.units.part(part.name, part.qty)).join(ar.units.joiner)}
    </span>
  );
}
