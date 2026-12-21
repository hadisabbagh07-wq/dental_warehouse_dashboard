import { Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { ProportionBar } from '@/core/charts/proportion-bar';
import { daysSince } from '@/core/dates';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';
import { Pill } from '@/core/ui/pill';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { DebtorsPage, DebtsSummary } from '@/features/debts/api/schemas';
import { useDebtsSummary } from '@/features/debts/hooks/use-debts-summary';
import { useTopDebtors } from '@/features/debts/hooks/use-top-debtors';
import { daysText, overviewCopy } from '../copy';

const copy = overviewCopy.debts;
const DEBTORS = 4;

const bucketTone = {
  lt30: { bar: 'fill-primary', dot: 'bg-primary' },
  '30to60': { bar: 'fill-warning', dot: 'bg-warning' },
  gt60: { bar: 'fill-danger', dot: 'bg-danger' },
} as const;

/** Age pill of the oldest open invoice: older debts stand out. */
function agePillTone(days: number) {
  if (days > 60) return 'danger';
  if (days >= 30) return 'warning';
  return 'primary';
}

/** "الديون" (Option B): server total, aging (BF-22, fake-only) and the biggest debtors. */
export function DebtsCard({ className }: { className?: string | undefined }) {
  const summary = useDebtsSummary();
  const debtors = useTopDebtors(DEBTORS);
  const failed = summary.error ?? debtors.error;

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title={copy.title}
        action={
          <Link to="/debts" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            {copy.all}
          </Link>
        }
      />
      {failed && !(summary.data && debtors.data) ? (
        <ErrorState
          message={failed.message}
          retrying={summary.isFetching || debtors.isFetching}
          onRetry={() => {
            void summary.refetch();
            void debtors.refetch();
          }}
        />
      ) : !summary.data || !debtors.data ? (
        <LoadingRegion>
          <div className="flex flex-col gap-4">
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </LoadingRegion>
      ) : summary.data.debtors_count === 0 ? (
        <EmptyState icon={Wallet} title={copy.title} description={copy.empty} />
      ) : (
        <DebtsBody summary={summary.data} debtors={debtors.data} />
      )}
    </Card>
  );
}

function DebtsBody({ summary, debtors }: { summary: DebtsSummary; debtors: DebtorsPage }) {
  const now = useMemo(() => new Date(), []);
  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap items-baseline gap-3">
        <span className="text-2xl font-bold text-ink">
          <Money value={summary.total_debt.usd} currency="usd" />
        </span>
        <span className="text-sm text-muted">{copy.total(summary.debtors_count)}</span>
      </p>

      {summary.aging && summary.aging.length > 0 && (
        <>
          <ProportionBar
            segments={summary.aging.map((b) => ({
              key: b.bucket,
              percent: b.share_percent,
              className: bucketTone[b.bucket].bar,
            }))}
          />
          <ul className="grid grid-cols-3 gap-3">
            {summary.aging.map((b) => (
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
                  <p className="text-sm text-muted">{copy.customers(b.customers_count)}</p>
                </Tile>
              </li>
            ))}
          </ul>
        </>
      )}

      <table className="w-full text-sm">
        <caption className="mb-2 text-start text-md font-bold text-ink">{copy.debtorsTitle}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 text-start font-medium">
              {copy.customer}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.type}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.debt}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.oldest}
            </th>
          </tr>
        </thead>
        <tbody>
          {debtors.items.map((d) => {
            const days = d.oldest_invoice_at === null ? null : daysSince(d.oldest_invoice_at, now);
            return (
              <tr key={d.customer.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-3 text-start font-semibold text-ink">
                  {d.customer.name}
                </th>
                <td className="py-3 text-muted">{d.customer.type_label ?? '—'}</td>
                <td className="py-3 font-bold text-ink">
                  <Money value={d.remaining.usd} currency="usd" />
                </td>
                <td className="py-3">
                  {days === null ? '—' : <Pill tone={agePillTone(days)}>{daysText(days)}</Pill>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
