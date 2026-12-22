import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { formatDateTime } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Card, CardHeader } from '@/core/ui/card';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { invoicesCopy } from '../copy';
import { useInvoiceReturns } from '../hooks/use-invoices';
import { MoneyStack } from '@/core/ui/money-stack';

const copy = invoicesCopy.details;

/** `GET /invoices/{id}/returns`: who returned what and when, with the server's totals. */
export function InvoiceReturns({ invoiceId }: { invoiceId: number }) {
  const returns = useInvoiceReturns(invoiceId, true);
  let body;
  if (returns.isPending) {
    body = (
      <div role="status" aria-label={ar.states.loading}>
        <Skeleton className="h-16 w-full" />
      </div>
    );
  } else if (returns.isError) {
    body = (
      <ErrorState
        message={isApiError(returns.error) ? returns.error.message : ar.api.invalidResponse}
        onRetry={() => void returns.refetch()}
        retrying={returns.isFetching}
      />
    );
  } else if (returns.data.length === 0) {
    body = <p className="text-sm text-muted">{copy.returnsEmpty}</p>;
  } else {
    body = (
      <ul className="flex flex-col gap-3">
        {returns.data.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-4 rounded-tile bg-surface-alt p-4">
            <div className="flex flex-col gap-1 text-sm">
              <span className="font-semibold text-ink">
                <bdi dir="ltr">{row.return_number}</bdi>
              </span>
              <span className="text-muted">
                {formatDateTime(row.returned_at)}
                {row.processed_by !== null && ` · ${copy.returnBy(row.processed_by.name)}`}
              </span>
              <ul className="text-ink">
                {row.items.map((item) => (
                  <li key={item.invoice_item_id}>{copy.returnItem(item.product_name, item.quantity)}</li>
                ))}
              </ul>
              {row.reissued_invoice_id !== null && (
                <Link
                  to={`/invoices/${String(row.reissued_invoice_id)}`}
                  className="font-semibold text-primary-strong hover:underline"
                >
                  {copy.reissuedAs}
                </Link>
              )}
            </div>
            <MoneyStack value={row.total} strong />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <Card>
      <CardHeader title={copy.returns} />
      {body}
    </Card>
  );
}
