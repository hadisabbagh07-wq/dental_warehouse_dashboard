import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { MoneyStack } from '@/core/ui/money-stack';
import { Pill } from '@/core/ui/pill';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';
import { cn } from '@/core/ui/cn';
import type { Account } from '../api/schemas';
import { customersCopy } from '../copy';
import { useCustomerAccount } from '../hooks/use-customers';

const copy = customersCopy.details;

interface FigureProps {
  label: string;
  hint?: string;
  value: Account['credit'];
  tone?: 'danger' | 'success';
}

function Figure({ label, hint, value, tone }: FigureProps) {
  const color =
    tone === 'danger' ? 'text-danger-text' : tone === 'success' ? 'text-success-text' : 'text-ink';
  return (
    <Tile className="flex flex-col gap-2">
      <span className="text-sm text-muted">{label}</span>
      <Money className={cn('text-2xl font-bold', color)} value={value.usd} currency="usd" />
      <Money className="text-sm text-muted" value={value.syp} currency="syp" />
      {hint !== undefined && <span className="text-sm text-muted">{hint}</span>}
    </Tile>
  );
}

function OpenInvoices({ account }: { account: Account }) {
  if (account.open_invoices.length === 0) return <p className="text-sm text-muted">{copy.openEmpty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.openInvoices(account.open_invoices_count)}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.number}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.date}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.dueDate}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.total}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.invoicePaid}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.due}
            </th>
          </tr>
        </thead>
        <tbody>
          {account.open_invoices.map((invoice) => (
            <tr key={invoice.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal whitespace-nowrap">
                <Link
                  to={`/invoices/${String(invoice.id)}`}
                  className="font-semibold text-ink hover:text-primary-strong hover:underline"
                >
                  <bdi dir="ltr">{invoice.invoice_number}</bdi>
                </Link>
              </th>
              <td className="py-3 pe-4 whitespace-nowrap text-ink">{formatDate(invoice.finalized_at)}</td>
              <td className="py-3 pe-4">
                <span className="flex flex-col items-start gap-1 whitespace-nowrap text-ink">
                  {invoice.due_date === null ? (
                    <span className="text-muted">{copy.noDueDate}</span>
                  ) : (
                    formatDate(invoice.due_date)
                  )}
                  {invoice.is_overdue && <Pill tone="danger">{copy.overduePill}</Pill>}
                </span>
              </td>
              <td className="py-3 pe-4">
                <MoneyStack value={invoice.total} />
              </td>
              <td className="py-3 pe-4">
                <MoneyStack value={invoice.paid} />
              </td>
              <td className="py-3">
                <span className="flex flex-col items-start gap-1">
                  <MoneyStack value={invoice.due} strong />
                  {invoice.payment_status === 'partial' && <Pill tone="primary">{copy.partial}</Pill>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Balance tiles and open invoices from `GET /customers/{id}/account`. Every amount is the server's. */
export function CustomerAccount({ customerId }: { customerId: number }) {
  const account = useCustomerAccount(customerId);
  if (account.isPending)
    return (
      <Card>
        <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </Card>
    );
  if (account.isError)
    return (
      <Card>
        <CardHeader title={copy.account} />
        <ErrorState
          message={isApiError(account.error) ? account.error.message : ar.api.invalidResponse}
          onRetry={() => void account.refetch()}
          retrying={account.isFetching}
        />
      </Card>
    );
  const data = account.data;
  return (
    <>
      <Card>
        <CardHeader title={copy.account} />
        <div className="grid grid-cols-2 gap-4 desktop:grid-cols-4">
          <Figure label={copy.netBalance} hint={copy.netBalanceHint} value={data.net_balance} />
          <Figure label={copy.outstanding} value={data.outstanding_debt} tone="danger" />
          <Figure label={copy.overdue} value={data.overdue_debt} />
          <Figure label={copy.credit} hint={copy.creditHint} value={data.credit} tone="success" />
        </div>
        <dl className="mt-4 flex flex-wrap gap-6 text-sm">
          <div className="flex items-center gap-2">
            <dt className="text-muted">{copy.invoiced}</dt>
            <dd className="font-semibold text-ink">
              <Money value={data.invoiced.usd} currency="usd" />
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-muted">{copy.paid}</dt>
            <dd className="font-semibold text-ink">
              <Money value={data.paid.usd} currency="usd" />
            </dd>
          </div>
        </dl>
      </Card>
      <Card>
        <CardHeader title={copy.openInvoices(data.open_invoices_count)} />
        <OpenInvoices account={data} />
      </Card>
    </>
  );
}
