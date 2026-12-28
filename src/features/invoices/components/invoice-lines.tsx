import { Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { capabilities } from '@/app/capabilities';
import { Button } from '@/core/ui/button';
import { Card, CardHeader } from '@/core/ui/card';
import { Pill } from '@/core/ui/pill';
import type { Invoice, InvoiceItem } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { linePriceName } from './line-helpers';
import { MoneyStack } from '@/core/ui/money-stack';

const copy = invoicesCopy.details;
const actions = invoicesCopy.actions;

interface InvoiceLinesProps {
  invoice: Invoice;
  /** Final invoices only: per-line quantity and remove buttons, and the card actions. */
  editable: boolean;
  headerActions?: ReactNode;
  onEditQuantity: (item: InvoiceItem) => void;
  onRemove: (item: InvoiceItem) => void;
}

/** Lines with price name, the real price (super admin) next to the selling price, and server totals. */
export function InvoiceLines({
  invoice,
  editable,
  headerActions,
  onEditQuantity,
  onRemove,
}: InvoiceLinesProps) {
  const showReal = invoice.items.some((item) => item.real_unit_price !== undefined);
  const columns = 5 + (showReal ? 1 : 0);
  return (
    <Card>
      <CardHeader
        title={copy.lines}
        description={editable ? actions.editsHint : undefined}
        action={headerActions}
      />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{copy.lines}</caption>
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.product}
              </th>
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.priceName}
              </th>
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.quantity}
              </th>
              {showReal && (
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.realPrice}
                </th>
              )}
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.adjustedPrice}
              </th>
              <th scope="col" className="py-2 pe-4 text-start font-medium">
                {copy.lineTotal}
              </th>
              {editable && (
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  <span className="sr-only">{copy.lineActions}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => {
              const name = linePriceName(item);
              return (
                <tr key={item.id} className="border-b border-border">
                  <th scope="row" className="py-3 pe-4 text-start font-normal">
                    <Link
                      to={`/products/${String(item.product_id)}`}
                      className="font-semibold text-ink hover:text-primary-strong hover:underline"
                    >
                      {item.product_name}
                    </Link>
                  </th>
                  <td className="py-3 pe-4">
                    {name === null ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <Pill tone="primary">{name}</Pill>
                    )}
                  </td>
                  <td className="py-3 pe-4">
                    <span className="flex flex-col items-start gap-1">
                      <span className="font-semibold text-ink tabular-nums">{item.quantity}</span>
                      {capabilities.units && item.unit_name != null && (
                        <span className="text-sm text-muted">{item.unit_name}</span>
                      )}
                      {item.returned_quantity > 0 && (
                        <Pill tone="warning">{copy.returned(item.returned_quantity)}</Pill>
                      )}
                    </span>
                  </td>
                  {showReal && (
                    <td className="py-3 pe-4">
                      {item.real_unit_price === undefined ? '—' : <MoneyStack value={item.real_unit_price} />}
                    </td>
                  )}
                  <td className="py-3 pe-4">
                    <MoneyStack value={item.adjusted_unit_price} />
                  </td>
                  <td className="py-3 pe-4">
                    <MoneyStack value={item.adjusted_line_total} strong />
                  </td>
                  {editable && (
                    <td className="py-3">
                      <span className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="iconSm"
                          aria-label={actions.editQuantity(item.product_name)}
                          onClick={() => {
                            onEditQuantity(item);
                          }}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        {capabilities.removeInvoiceLine && item.returned_quantity === 0 && (
                          <Button
                            variant="ghost"
                            size="iconSm"
                            className="text-danger-text hover:bg-danger-tint"
                            aria-label={actions.removeLine(item.product_name)}
                            onClick={() => {
                              onRemove(item);
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        )}
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            {invoice.totals.real !== undefined && (
              <tr>
                <th scope="row" colSpan={columns - 1} className="pt-4 text-start font-semibold text-muted">
                  {copy.realTotal}
                </th>
                <td colSpan={editable ? 2 : 1} className="pt-4">
                  <MoneyStack value={invoice.totals.real} />
                </td>
              </tr>
            )}
            <tr>
              <th scope="row" colSpan={columns - 1} className="pt-4 text-start text-md font-bold text-ink">
                {copy.total}
              </th>
              <td colSpan={editable ? 2 : 1} className="pt-4">
                <MoneyStack value={invoice.totals.adjusted} strong />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}
