import { ar } from '@/core/i18n/ar';
import { type Decimal, formatRate, SYP_SUFFIX } from '@/core/money';
import { Button } from './button';
import { Skeleton } from './skeleton';

interface RateHeroProps {
  title: string;
  editLabel: string;
  /** The server's current rate; `undefined` while loading. */
  rate: Decimal | undefined;
  error: string | null;
  retrying: boolean;
  onRetry: () => void;
  onEdit: () => void;
  /** Extra line under the rate (e.g. who set it and when). */
  footnote?: string | undefined;
}

/** The Option B gradient rate card ("سعر الدولار اليوم") with "تعديل السعر". Display only. */
export function RateHero({
  title,
  editLabel,
  rate,
  error,
  retrying,
  onRetry,
  onEdit,
  footnote,
}: RateHeroProps) {
  return (
    <section className="flex h-full flex-col justify-between gap-3 rounded-card border border-rate-border bg-rate-card p-4 text-on-primary shadow-rate">
      <h2 className="text-sm font-semibold">{title}</h2>
      {rate !== undefined ? (
        <p className="text-2xl font-bold whitespace-nowrap tabular-nums">
          {formatRate(rate)} {SYP_SUFFIX}
        </p>
      ) : error !== null ? (
        <p className="text-sm">{error}</p>
      ) : (
        <Skeleton className="h-8 w-32 bg-on-primary/30" />
      )}
      {footnote !== undefined && <p className="text-sm">{footnote}</p>}
      <div>
        {error !== null && rate === undefined ? (
          <Button variant="onRate" size="sm" loading={retrying} onClick={onRetry}>
            {ar.states.retry}
          </Button>
        ) : (
          <Button variant="onRate" size="sm" disabled={rate === undefined} onClick={onEdit}>
            {editLabel}
          </Button>
        )}
      </div>
    </section>
  );
}
