import { Link } from 'react-router';
import { formatDateTime } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import type { StockMovement } from '../api/schemas';
import { stockCopy } from '../copy';
import { SignedQuantity } from './stock-bits';

const copy = stockCopy.product;

/** "إدخال" / "بيع"; a purchase movement that takes stock out (a cancelled purchase) reads "إلغاء إدخال". */
function movementTypeLabel(movement: StockMovement) {
  if (movement.type === 'purchase' && movement.quantity < 0) return stockCopy.movementType.purchaseReversed;
  return stockCopy.movementType[movement.type];
}

/** A product's stock movements, newest first (the server's order). */
export function MovementsTable({
  movements,
  caption,
}: {
  movements: readonly StockMovement[];
  caption: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 text-start font-medium">
              {copy.date}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.type}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.change}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.source}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.by}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.note}
            </th>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => (
            <tr key={movement.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal whitespace-nowrap text-ink">
                {formatDateTime(movement.created_at)}
              </th>
              <td className="py-3 pe-4 text-ink">{movementTypeLabel(movement)}</td>
              <td className="py-3 pe-4">
                <SignedQuantity value={movement.quantity} />
              </td>
              <td className="py-3 pe-4 text-ink">
                {movement.purchase_invoice_id === null ? (
                  stockCopy.movementSource[movement.source]
                ) : (
                  <Link
                    to={`/stock/purchases/${String(movement.purchase_invoice_id)}`}
                    className="text-primary-strong hover:underline"
                  >
                    {stockCopy.movementSource[movement.source]}
                  </Link>
                )}
              </td>
              <td className="py-3 pe-4 text-ink">{movement.user?.name ?? ar.common.none}</td>
              <td className="py-3 text-muted">{movement.note ?? ar.common.none}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
