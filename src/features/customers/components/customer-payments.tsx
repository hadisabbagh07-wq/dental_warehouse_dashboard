import { useState } from 'react';
import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { formatDateTime } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Card, CardHeader } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { Pagination } from '@/core/ui/pagination';
import { Pill } from '@/core/ui/pill';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { customersCopy } from '../copy';
import { useCustomerPayments } from '../hooks/use-customers';

const copy = customersCopy.details;
const methodName = (method: string) => ar.paymentMethods[method] ?? method;

/** `GET /customers/{id}/payments`: newest first, voided ones struck through with their reason. */
export function CustomerPayments({ customerId }: { customerId: number }) {
  const [page, setPage] = useState(1);
  const payments = useCustomerPayments(customerId, page);
  let body;
  if (payments.isPending) {
    body = (
      <div role="status" aria-label={ar.states.loading}>
        <Skeleton className="h-32 w-full" />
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
    body = <p className="text-sm text-muted">{copy.paymentsEmpty}</p>;
  } else {
    const { pagination } = payments.data;
    body = (
      <div className="flex flex-col gap-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{copy.payments}</caption>
            <thead>
              <tr className="border-b border-border text-muted">
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.paidAt}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.amount}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.method}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.receivedBy}
                </th>
                <th scope="col" className="py-2 text-start font-medium">
                  {copy.allocations}
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.data.items.map((payment) => (
                <tr key={payment.id} className="border-b border-border last:border-b-0">
                  <th scope="row" className="py-3 pe-4 text-start font-normal whitespace-nowrap text-ink">
                    {formatDateTime(payment.paid_at)}
                  </th>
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
                  <td className="py-3 pe-4 text-ink">{payment.received_by?.name ?? '—'}</td>
                  <td className="py-3">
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination.last_page > 1 && (
          <Pagination
            label={copy.payments}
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
      <CardHeader title={copy.payments} />
      {body}
    </Card>
  );
}
