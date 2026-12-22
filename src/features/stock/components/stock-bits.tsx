import { Pill } from '@/core/ui/pill';
import { stockCopy } from '../copy';

/** نفد / منخفض / متوفر from the server's quantity and `is_low_stock`. */
export function StockStatusPill({ quantity, low }: { quantity: number; low: boolean }) {
  if (quantity <= 0) return <Pill tone="danger">{stockCopy.status.out}</Pill>;
  if (low) return <Pill tone="warning">{stockCopy.status.low}</Pill>;
  return <Pill tone="success">{stockCopy.status.ok}</Pill>;
}

/** A movement's signed quantity, e.g. "+10" or "−3" (a count, not money). */
export function SignedQuantity({ value }: { value: number }) {
  const text = value > 0 ? `+${String(value)}` : value < 0 ? `−${String(-value)}` : '0';
  return (
    <bdi
      dir="ltr"
      className={
        value < 0
          ? 'font-semibold text-danger-text tabular-nums'
          : 'font-semibold text-success-text tabular-nums'
      }
    >
      {text}
    </bdi>
  );
}
