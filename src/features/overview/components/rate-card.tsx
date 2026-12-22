import { useState } from 'react';
import { RateHero } from '@/core/ui/rate-hero';
import { useCurrentRate } from '@/features/exchange-rates/hooks/use-exchange-rate';
import { overviewCopy } from '../copy';
import { RateDialog } from './rate-dialog';

/** "سعر الدولار اليوم" (Option B gradient card) with "تعديل السعر". */
export function RateCard() {
  const rate = useCurrentRate();
  const [editing, setEditing] = useState(false);

  return (
    <>
      <RateHero
        title={overviewCopy.rate.title}
        editLabel={overviewCopy.rate.edit}
        rate={rate.data?.usd_to_syp}
        error={rate.isError ? rate.error.message : null}
        retrying={rate.isFetching}
        onRetry={() => {
          void rate.refetch();
        }}
        onEdit={() => {
          setEditing(true);
        }}
      />
      {rate.data && (
        <RateDialog
          open={editing}
          current={rate.data.usd_to_syp}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
