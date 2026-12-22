import { Link } from 'react-router';
import { formatDateTime } from '@/core/dates';
import { Card, CardHeader } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { Pill } from '@/core/ui/pill';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { MoneyStack } from '@/core/ui/money-stack';

const copy = invoicesCopy.details;

const methodName = (method: string) => invoicesCopy.methods[method] ?? method;

/** Paid / due (or where a replaced invoice's balance went), then every payment on this invoice (voided ones marked). */
export function InvoicePayments({ invoice }: { invoice: Invoice }) {
  // A replaced invoice's balance lives on its replacement: never show it as still owed here.
  const replacement = invoice.status === 'replaced' ? invoice.reissue.replaced_by : null;
  return (
    <Card>
      <CardHeader title={copy.payments} />
      <dl className="mb-4 grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-muted">{copy.paid}</dt>
          <dd>
            <MoneyStack value={invoice.payment.paid} strong />
          </dd>
        </div>
        {replacement === null ? (
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted">{copy.due}</dt>
            <dd>
              <MoneyStack value={invoice.payment.due} strong />
            </dd>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted">{copy.due}</dt>
            <dd className="text-sm font-semibold text-ink">
              {copy.balanceMoved}{' '}
              <Link
                to={`/invoices/${String(replacement.id)}`}
                className="text-primary-strong hover:underline"
              >
                <bdi dir="ltr">{replacement.invoice_number}</bdi>
              </Link>
            </dd>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-muted">{copy.returnedTotal}</dt>
          <dd>
            <MoneyStack value={invoice.returns.returned} />
          </dd>
        </div>
      </dl>
      {invoice.payments.length === 0 ? (
        <p className="text-sm text-muted">{copy.paymentsEmpty}</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{copy.payments}</caption>
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.paidAt}
              </th>
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.method}
              </th>
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.amount}
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.payments.map((payment) => (
              <tr key={payment.payment_id} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-3 pe-4 text-start font-normal text-ink">
                  {formatDateTime(payment.paid_at)}
                </th>
                <td className="py-3 pe-4 text-ink">
                  <span className="flex flex-wrap items-center gap-2">
                    {methodName(payment.method)}
                    {payment.is_voided && <Pill tone="danger">{copy.voided}</Pill>}
                  </span>
                </td>
                <td className="py-3">
                  <span className="flex flex-col items-start gap-1">
                    <Money
                      className={payment.is_voided ? 'text-muted line-through' : 'font-semibold text-ink'}
                      value={payment.original_amount}
                      currency={payment.currency === 'syp' ? 'syp' : 'usd'}
                    />
                    <Money
                      className="text-muted"
                      value={payment.currency === 'syp' ? payment.amount.usd : payment.amount.syp}
                      currency={payment.currency === 'syp' ? 'usd' : 'syp'}
                    />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
