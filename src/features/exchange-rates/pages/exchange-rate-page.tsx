import { Coins } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/core/api';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Card, CardHeader } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { RateChangeDialog } from '@/core/ui/rate-change-dialog';
import { RateHero } from '@/core/ui/rate-hero';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useToast } from '@/core/ui/use-toast';
import { RateChartCard } from '../components/rate-chart-card';
import { RateHistoryTable } from '../components/rate-history-table';
import { ratesCopy } from '../copy';
import { useCurrentRate, useRatePage, useSetRate } from '../hooks/use-exchange-rate';

const copy = ratesCopy;

/** سعر الصرف (Phase 8): the current rate, the last 90 days, every change, and "تعديل السعر". */
export function ExchangeRatePage() {
  const current = useCurrentRate();
  const [page, setPage] = useState(1);
  const rates = useRatePage(page);
  // The newest change (who set the current rate and when) is the first row of page 1.
  const latest = useRatePage(1).data?.items[0];
  const setRate = useSetRate();
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  let body;
  if (rates.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  } else if (rates.isError) {
    body = (
      <ErrorState
        message={isApiError(rates.error) ? rates.error.message : ar.api.invalidResponse}
        onRetry={() => void rates.refetch()}
        retrying={rates.isFetching}
      />
    );
  } else if (rates.data.items.length === 0) {
    body = <EmptyState icon={Coins} title={copy.table.emptyTitle} description={copy.table.emptyBody} />;
  } else {
    const { pagination } = rates.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={rates.isPlaceholderData || undefined}>
        <RateHistoryTable rates={rates.data.items} currentId={latest?.id} />
        <Pagination
          label={copy.table.caption}
          page={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total ?? rates.data.items.length}
          onChange={setPage}
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader title={copy.page.title} description={copy.page.description} />
      <div className="grid grid-cols-3 gap-4">
        <RateHero
          title={copy.page.current}
          editLabel={copy.page.edit}
          rate={current.data?.usd_to_syp}
          error={current.isError ? current.error.message : null}
          retrying={current.isFetching}
          onRetry={() => {
            void current.refetch();
          }}
          onEdit={() => {
            setEditing(true);
          }}
          footnote={
            latest?.set_by ? copy.page.setBy(latest.set_by.name, formatDate(latest.created_at)) : undefined
          }
        />
        <div className="col-span-2">
          <RateChartCard />
        </div>
      </div>
      <Card className="mt-4 flex flex-col">
        <CardHeader title={copy.table.title} />
        {body}
      </Card>
      {current.data && (
        <RateChangeDialog
          open={editing}
          current={current.data.usd_to_syp}
          onClose={() => {
            setEditing(false);
          }}
          saving={setRate.isPending}
          onSave={async (usdToSyp) => (await setRate.mutateAsync({ usd_to_syp: usdToSyp })).message}
          onSaved={(message) => {
            toast.success(message);
          }}
        />
      )}
    </>
  );
}
