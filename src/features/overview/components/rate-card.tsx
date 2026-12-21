import { useState } from 'react';
import { formatRate, SYP_SUFFIX } from '@/core/money';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Skeleton } from '@/core/ui/skeleton';
import { useCurrentRate } from '@/features/exchange-rates/hooks/use-exchange-rate';
import { overviewCopy } from '../copy';
import { RateDialog } from './rate-dialog';

/** "سعر الدولار اليوم" (Option B gradient card) with "تعديل السعر". */
export function RateCard() {
  const rate = useCurrentRate();
  const [editing, setEditing] = useState(false);

  return (
    <section className="flex h-full flex-col justify-between gap-3 rounded-card border border-rate-border bg-rate-card p-4 text-on-primary shadow-rate">
      <h2 className="text-sm font-semibold">{overviewCopy.rate.title}</h2>
      {rate.data ? (
        <p className="text-2xl font-bold whitespace-nowrap tabular-nums">
          {formatRate(rate.data.usd_to_syp)} {SYP_SUFFIX}
        </p>
      ) : rate.isError ? (
        <p className="text-sm">{rate.error.message}</p>
      ) : (
        <Skeleton className="h-8 w-32 bg-on-primary/30" />
      )}
      <div>
        {rate.isError ? (
          <Button
            variant="onRate"
            size="sm"
            loading={rate.isFetching}
            onClick={() => {
              void rate.refetch();
            }}
          >
            {ar.states.retry}
          </Button>
        ) : (
          <Button
            variant="onRate"
            size="sm"
            disabled={!rate.data}
            onClick={() => {
              setEditing(true);
            }}
          >
            {overviewCopy.rate.edit}
          </Button>
        )}
      </div>
      {rate.data && (
        <RateDialog
          open={editing}
          current={rate.data.usd_to_syp}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </section>
  );
}
