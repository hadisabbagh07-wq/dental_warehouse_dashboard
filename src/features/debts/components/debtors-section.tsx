import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { daysSince, formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { signOf } from '@/core/money';
import { Card } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { MoneyStack } from '@/core/ui/money-stack';
import { Pagination } from '@/core/ui/pagination';
import { Pill } from '@/core/ui/pill';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { debtsCopy } from '../copy';
import { useDebtors } from '../hooks/use-debts';

const copy = debtsCopy.debtors;

/** Age pill of the oldest open invoice, in the aging buckets' colours. */
const ageTone = (days: number) => (days > 60 ? 'danger' : days >= 30 ? 'warning' : 'primary');

/** "أكبر المدينين": `GET /debts?sort=amount`, by customer, largest debt first. */
export function DebtorsSection() {
  const [page, setPage] = useState(1);
  const debtors = useDebtors(page);
  const [now] = useState(() => new Date());

  let body;
  if (debtors.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  } else if (debtors.isError) {
    body = (
      <ErrorState
        message={isApiError(debtors.error) ? debtors.error.message : ar.api.invalidResponse}
        onRetry={() => void debtors.refetch()}
        retrying={debtors.isFetching}
      />
    );
  } else if (debtors.data.debtors.items.length === 0) {
    body = <EmptyState icon={Wallet} title={copy.emptyTitle} description={copy.emptyBody} />;
  } else {
    const { items, pagination } = debtors.data.debtors;
    const first = (pagination.current_page - 1) * pagination.per_page;
    body = (
      <div className="flex flex-col gap-4" aria-busy={debtors.isPlaceholderData || undefined}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{copy.caption}</caption>
            <thead>
              <tr className="border-b border-border text-muted">
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.rank}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.customer}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.openInvoices}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.debt}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.overdue}
                </th>
                <th scope="col" className="py-2 text-start font-medium">
                  {copy.oldest}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => {
                const age = row.oldest_invoice_at === null ? null : daysSince(row.oldest_invoice_at, now);
                return (
                  <tr key={row.customer_id} className="border-b border-border last:border-b-0">
                    <td className="py-3 pe-4 text-muted tabular-nums">{first + index + 1}</td>
                    <th scope="row" className="py-3 pe-4 text-start font-normal">
                      <span className="flex flex-col items-start gap-1">
                        <Link
                          to={`/customers/${String(row.customer_id)}`}
                          className="font-semibold text-ink hover:text-primary-strong hover:underline"
                        >
                          {row.customer_name}
                        </Link>
                        {row.customer_phone !== null && (
                          <bdi dir="ltr" className="text-muted tabular-nums">
                            {row.customer_phone}
                          </bdi>
                        )}
                      </span>
                    </th>
                    <td className="py-3 pe-4 text-ink tabular-nums">{row.open_invoices}</td>
                    <td className="py-3 pe-4">
                      <MoneyStack value={row.debt} strong />
                    </td>
                    <td className="py-3 pe-4">
                      {signOf(row.overdue_usd) === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <Money
                          className="font-semibold text-danger-text"
                          value={row.overdue_usd}
                          currency="usd"
                        />
                      )}
                    </td>
                    <td className="py-3">
                      {row.oldest_invoice_at === null || age === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <span className="flex flex-col items-start gap-1 whitespace-nowrap">
                          <Pill tone={ageTone(age)}>{copy.age(age)}</Pill>
                          <span className="text-muted">{formatDate(row.oldest_invoice_at)}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {pagination.last_page > 1 && (
          <Pagination
            label={copy.caption}
            page={pagination.current_page}
            lastPage={pagination.last_page}
            total={pagination.total}
            onChange={setPage}
          />
        )}
      </div>
    );
  }
  return (
    <Card>
      <h2 className="mb-4 text-lg font-bold text-ink">{copy.title}</h2>
      {body}
    </Card>
  );
}
