import { Link } from 'react-router';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Money } from '@/core/ui/money';
import type { Purchase } from '../api/schemas';
import { purchasesCopy } from '../copy';
import { PurchaseStatusPill } from './purchase-bits';

const copy = purchasesCopy.list;

/** Purchase invoices, newest first; the number links to the details. Totals come from the server. */
export function PurchasesTable({ purchases }: { purchases: readonly Purchase[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.tableCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 text-start font-medium">
              {copy.number}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.supplier}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.date}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.items}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.total}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.status}
            </th>
            <th scope="col" className="hidden py-2 text-start font-medium desktop:table-cell">
              {copy.by}
            </th>
          </tr>
        </thead>
        <tbody>
          {purchases.map((purchase) => (
            <tr key={purchase.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal">
                <Link
                  to={`/stock/purchases/${String(purchase.id)}`}
                  className="font-semibold text-ink hover:text-primary-strong hover:underline"
                >
                  <bdi dir="ltr">{purchase.purchase_number}</bdi>
                </Link>
              </th>
              <td className="py-3 pe-4">
                <span className="flex flex-col items-start gap-1">
                  <span className="text-ink">{purchase.supplier_name}</span>
                  {purchase.supplier_invoice_number !== null && (
                    <bdi dir="ltr" className="text-muted">
                      {purchase.supplier_invoice_number}
                    </bdi>
                  )}
                </span>
              </td>
              <td className="py-3 pe-4 whitespace-nowrap text-ink">{formatDate(purchase.purchased_at)}</td>
              <td className="py-3 pe-4 text-ink">
                {copy.itemsCount(purchase.items_count, purchase.total_quantity)}
              </td>
              <td className="py-3 pe-4">
                <span className="flex flex-col items-start gap-1">
                  <Money className="font-semibold text-ink" value={purchase.total.usd} currency="usd" />
                  <Money className="text-muted" value={purchase.total.syp} currency="syp" />
                </span>
              </td>
              <td className="py-3 pe-4">
                <PurchaseStatusPill purchase={purchase} />
              </td>
              <td className="hidden py-3 text-ink desktop:table-cell">
                {purchase.user?.name ?? ar.common.none}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
