import { Ban, HandCoins, SearchX } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { formatDateTime } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { Pagination } from '@/core/ui/pagination';
import { Pill } from '@/core/ui/pill';
import { Segmented } from '@/core/ui/segmented';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { Payment, PaymentFilters } from '../api/schemas';
import { debtsCopy } from '../copy';
import { usePayments } from '../hooks/use-debts';
import { VoidPaymentDialog } from './void-payment-dialog';

const copy = debtsCopy.payments;
const methodName = (method: string) => ar.paymentMethods[method] ?? method;

/** "الدفعات": `GET /payments`, newest first; the super admin voids one with a reason. */
export function PaymentsSection() {
  const [filters, setFilters] = useState<PaymentFilters>({ page: 1, voided: 'all' });
  const payments = usePayments(filters);
  const [voiding, setVoiding] = useState<Payment | null>(null);

  let body;
  if (payments.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  } else if (payments.isError) {
    body = (
      <ErrorState
        message={isApiError(payments.error) ? payments.error.message : ar.api.invalidResponse}
        onRetry={() => void payments.refetch()}
        retrying={payments.isFetching}
      />
    );
  } else if (payments.data.items.length === 0) {
    body =
      filters.voided === 'all' ? (
        <EmptyState icon={HandCoins} title={copy.emptyTitle} description={copy.emptyBody} />
      ) : (
        <EmptyState icon={SearchX} title={copy.noMatchTitle} description={copy.noMatchBody} />
      );
  } else {
    const { items, pagination } = payments.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={payments.isPlaceholderData || undefined}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{copy.caption}</caption>
            <thead>
              <tr className="border-b border-border text-muted">
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.paidAt}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.customer}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.amount}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.method}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.allocations}
                </th>
                <th scope="col" className="py-2 text-end font-medium">
                  <span className="sr-only">{copy.voidShort}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((payment) => (
                <tr key={payment.id} className="border-b border-border last:border-b-0">
                  <th scope="row" className="py-3 pe-4 text-start font-normal">
                    <span className="flex flex-col items-start gap-1 whitespace-nowrap">
                      <span className="text-ink">{formatDateTime(payment.paid_at)}</span>
                      {payment.received_by !== null && (
                        <span className="text-muted">{payment.received_by.name}</span>
                      )}
                    </span>
                  </th>
                  <td className="py-3 pe-4">
                    {payment.customer ? (
                      <Link
                        to={`/customers/${String(payment.customer.id)}`}
                        className="text-ink hover:text-primary-strong hover:underline"
                      >
                        {payment.customer.name}
                      </Link>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="py-3 pe-4">
                    <span className="flex flex-col items-start gap-1 whitespace-nowrap">
                      <Money
                        className={payment.is_voided ? 'text-muted line-through' : 'font-semibold text-ink'}
                        value={payment.amount}
                        currency={payment.currency === 'syp' ? 'syp' : 'usd'}
                      />
                      <Money
                        className="text-muted"
                        value={payment.currency === 'syp' ? payment.value.usd : payment.value.syp}
                        currency={payment.currency === 'syp' ? 'usd' : 'syp'}
                      />
                    </span>
                  </td>
                  <td className="py-3 pe-4 text-ink">
                    <span className="flex flex-col items-start gap-1">
                      {methodName(payment.method)}
                      {payment.is_voided && <Pill tone="danger">{copy.voided}</Pill>}
                      {payment.is_voided && payment.void_reason !== null && (
                        <span className="text-muted">{copy.voidReason(payment.void_reason)}</span>
                      )}
                    </span>
                  </td>
                  <td className="py-3 pe-4">
                    <span className="flex flex-wrap gap-2">
                      {payment.allocations.map((allocation) => (
                        <Link
                          key={allocation.invoice_id}
                          to={`/invoices/${String(allocation.invoice_id)}`}
                          className="text-primary-strong hover:underline"
                        >
                          <bdi dir="ltr">{allocation.invoice_number}</bdi>
                        </Link>
                      ))}
                    </span>
                  </td>
                  <td className="py-3 text-end">
                    {!payment.is_voided && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger-text hover:bg-danger-tint"
                        aria-label={copy.void(payment.id)}
                        onClick={() => {
                          setVoiding(payment);
                        }}
                      >
                        <Ban className="size-4" aria-hidden="true" />
                        {copy.voidShort}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          label={copy.caption}
          page={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          onChange={(page) => {
            setFilters((current) => ({ ...current, page }));
          }}
        />
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-6">
      <div role="search" aria-label={copy.filtersLabel} className="flex items-center gap-4">
        <span aria-hidden="true" className="text-sm font-semibold text-ink">
          {copy.status}
        </span>
        <Segmented
          label={copy.status}
          value={filters.voided}
          options={[
            { value: 'all', label: copy.statusAll },
            { value: 'active', label: copy.statusActive },
            { value: 'voided', label: copy.statusVoided },
          ]}
          onChange={(voided) => {
            setFilters({ page: 1, voided });
          }}
        />
      </div>
      {body}
      <VoidPaymentDialog
        payment={voiding}
        onClose={() => {
          setVoiding(null);
        }}
      />
    </Card>
  );
}
