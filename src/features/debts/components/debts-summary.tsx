import { capabilities } from '@/app/capabilities';
import { isApiError } from '@/core/api';
import { ProportionBar } from '@/core/charts/proportion-bar';
import { ar } from '@/core/i18n/ar';
import { formatPercent } from '@/core/money';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { debtsCopy } from '../copy';
import { useDebtsSummary } from '../hooks/use-debts-summary';

const copy = debtsCopy.summary;

const bucketTone = {
  lt30: { bar: 'fill-primary', dot: 'bg-primary' },
  '30to60': { bar: 'fill-warning', dot: 'bg-warning' },
  gt60: { bar: 'fill-danger', dot: 'bg-danger' },
} as const;

/** Totals and debt aging (BF-22, fake-only) from `GET /debts`. */
export function DebtsSummary() {
  const summary = useDebtsSummary();
  if (summary.isPending)
    return (
      <div role="status" aria-label={ar.states.loading} className="grid grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
    );
  if (summary.isError)
    return (
      <Card>
        <ErrorState
          message={isApiError(summary.error) ? summary.error.message : ar.api.invalidResponse}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      </Card>
    );
  const data = summary.data;
  return (
    <>
      <section aria-label={copy.label} className="grid grid-cols-2 gap-4 desktop:grid-cols-4">
        <Tile className="flex flex-col gap-2">
          <span className="text-sm text-muted">{copy.total}</span>
          <Money className="text-2xl font-bold text-ink" value={data.total_debt.usd} currency="usd" />
          <Money className="text-sm text-muted" value={data.total_debt.syp} currency="syp" />
        </Tile>
        <Tile className="flex flex-col gap-2">
          <span className="text-sm text-muted">{copy.overdue}</span>
          <Money
            className="text-2xl font-bold text-danger-text"
            value={data.overdue_debt.usd}
            currency="usd"
          />
          <Money className="text-sm text-muted" value={data.overdue_debt.syp} currency="syp" />
        </Tile>
        <Tile className="flex flex-col gap-2">
          <span className="text-sm text-muted">{copy.debtors}</span>
          <span className="text-2xl font-bold text-ink tabular-nums">{data.debtors_count}</span>
        </Tile>
        <Tile className="flex flex-col gap-2">
          <span className="text-sm text-muted">{copy.openInvoices}</span>
          <span className="text-2xl font-bold text-ink tabular-nums">{data.open_invoices}</span>
          <span className="text-sm text-danger-text">{copy.overdueInvoices(data.overdue_invoices)}</span>
        </Tile>
      </section>
      {capabilities.debtAging && data.aging && data.aging.length > 0 && (
        <Card className="flex flex-col gap-4">
          <CardHeader title={copy.aging} description={copy.agingHint} />
          <ProportionBar
            segments={data.aging.map((b) => ({
              key: b.bucket,
              percent: b.share_percent,
              className: bucketTone[b.bucket].bar,
            }))}
          />
          <ul className="grid grid-cols-3 gap-4">
            {data.aging.map((b) => (
              <li key={b.bucket}>
                <Tile className="flex flex-col gap-1 bg-page">
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <span
                      className={cn('size-2 rounded-full', bucketTone[b.bucket].dot)}
                      aria-hidden="true"
                    />
                    {copy.buckets[b.bucket]}
                  </p>
                  <p className="text-lg font-bold text-ink">
                    <Money value={b.amount.usd} currency="usd" />
                  </p>
                  <p className="text-sm text-muted">
                    {copy.customers(b.customers_count)} · {copy.share(formatPercent(b.share_percent))}
                  </p>
                </Tile>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
