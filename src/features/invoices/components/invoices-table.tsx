import { Link } from 'react-router';
import { formatDate } from '@/core/dates';
import type { InvoiceSummary } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { InvoiceStatusPill, PaymentPill } from './invoice-bits';
import { MoneyStack } from '@/core/ui/money-stack';

const copy = invoicesCopy.list;

/** Sale invoices, newest first; the number links to the details. Totals come from the server. */
export function InvoicesTable({ invoices }: { invoices: readonly InvoiceSummary[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.tableCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.number}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.date}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.customer}
            </th>
            <th scope="col" className="hidden py-2 pe-4 text-start font-medium desktop:table-cell">
              {copy.seller}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.total}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.status}
            </th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal whitespace-nowrap">
                <Link
                  to={`/invoices/${String(invoice.id)}`}
                  className="font-semibold text-ink hover:text-primary-strong hover:underline"
                >
                  <bdi dir="ltr">{invoice.invoice_number}</bdi>
                </Link>
              </th>
              <td className="py-3 pe-4 whitespace-nowrap text-ink">
                {formatDate(invoice.finalized_at ?? invoice.created_at)}
              </td>
              <td className="py-3 pe-4">
                {invoice.customer === null ? (
                  <span className="text-muted">{copy.walkIn}</span>
                ) : (
                  <span className="flex flex-col items-start gap-1">
                    <span className="text-ink">{invoice.customer.name}</span>
                    {invoice.customer.shop_name !== null && (
                      <span className="hidden text-muted desktop:inline">{invoice.customer.shop_name}</span>
                    )}
                  </span>
                )}
              </td>
              <td className="hidden py-3 pe-4 text-ink desktop:table-cell">{invoice.seller.name}</td>
              <td className="py-3 pe-4">
                <MoneyStack value={invoice.totals.adjusted} strong />
              </td>
              <td className="py-3">
                <span className="flex flex-col items-start gap-1">
                  <InvoiceStatusPill invoice={invoice} />
                  {/* Cancelled and replaced invoices carry no balance of their own. */}
                  {invoice.status === 'final' && <PaymentPill payment={invoice.payment} />}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
