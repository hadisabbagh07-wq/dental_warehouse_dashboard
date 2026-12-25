import { ProportionBar } from '@/core/charts/proportion-bar';
import type { Decimal } from '@/core/money';
import { Tile } from './card';
import { cn } from './cn';
import { Money } from './money';

export interface AgeBucket {
  /** The server's bucket key (`0_30`, `31_60`, `61_90`, `over_90`). */
  bucket: string;
  /** The server's label for the bucket. */
  label: string;
  debtUsd: Decimal;
  /** Already-worded detail line (e.g. the invoice count). */
  detail: string;
  /** The server's share of the total; the bar is drawn only when every bucket has one. */
  share?: Decimal | undefined;
}

/** Older debts get warmer colours; an unknown key stays neutral. */
const tone: Record<string, { bar: string; dot: string }> = {
  '0_30': { bar: 'fill-primary', dot: 'bg-primary' },
  '31_60': { bar: 'fill-warning', dot: 'bg-warning' },
  '61_90': { bar: 'fill-danger', dot: 'bg-danger' },
  over_90: { bar: 'fill-danger-text', dot: 'bg-danger-text' },
};
const neutral = { bar: 'fill-muted', dot: 'bg-muted' };

/** Debt by invoice age (`GET /reports/debt-aging`): one tile per server bucket. */
export function AgeBuckets({
  buckets,
  className,
}: {
  buckets: readonly AgeBucket[];
  /** Grid columns, e.g. `grid-cols-2`. */
  className?: string;
}) {
  const withShares = buckets.length > 0 && buckets.every((b) => b.share !== undefined);
  return (
    <div className="flex flex-col gap-3">
      {withShares && (
        <ProportionBar
          segments={buckets.flatMap((b) =>
            b.share === undefined
              ? []
              : [{ key: b.bucket, percent: b.share, className: (tone[b.bucket] ?? neutral).bar }],
          )}
        />
      )}
      <ul className={cn('grid gap-3', className)}>
        {buckets.map((b) => (
          <li key={b.bucket}>
            <Tile className="flex h-full flex-col gap-1 bg-page">
              <p className="flex items-center gap-2 text-sm text-muted">
                <span
                  className={cn('size-2 shrink-0 rounded-full', (tone[b.bucket] ?? neutral).dot)}
                  aria-hidden="true"
                />
                {b.label}
              </p>
              <p className="text-lg font-bold text-ink">
                <Money value={b.debtUsd} currency="usd" />
              </p>
              <p className="text-sm text-muted">{b.detail}</p>
            </Tile>
          </li>
        ))}
      </ul>
    </div>
  );
}
