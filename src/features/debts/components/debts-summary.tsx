import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { AgeBuckets } from '@/core/ui/age-buckets';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { debtsCopy } from '../copy';
import { useDebtAging } from '../hooks/use-debt-aging';
import { useDebtsSummary } from '../hooks/use-debts-summary';

const copy = debtsCopy.summary;

/** Totals from `GET /debts`, then debt by age from `GET /reports/debt-aging`. */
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
      <DebtAgingCard />
    </>
  );
}

/** "عمر الديون": the server's four buckets. Hidden while loading, on error or with no open debt. */
function DebtAgingCard() {
  const aging = useDebtAging();
  if (!aging.data || aging.data.invoices_count === 0) return null;
  return (
    <Card className="flex flex-col gap-4">
      <CardHeader title={copy.aging} description={copy.agingHint} />
      <AgeBuckets
        className="grid-cols-4"
        buckets={aging.data.buckets.map((b) => ({
          bucket: b.bucket,
          label: b.label,
          debtUsd: b.debt.usd,
          detail: copy.invoices(b.invoices_count),
          share: b.share_percent,
        }))}
      />
    </Card>
  );
}
