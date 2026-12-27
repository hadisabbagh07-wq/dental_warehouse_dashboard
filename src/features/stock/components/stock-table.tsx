import { History, PackagePlus } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import type { Product } from '@/features/products/api/schemas';
import { stockCopy } from '../copy';
import type { AdjustTarget } from './adjust-stock-dialog';
import { StockStatusPill } from './stock-bits';
import { capabilities } from '@/app/capabilities';
import { StockBreakdown } from '@/core/ui/stock-breakdown';

const copy = stockCopy.page;

interface StockTableProps {
  products: readonly Product[];
  onAdd: (product: AdjustTarget) => void;
}

/** One row per product: quantity, alert level, status, add stock, movements. */
export function StockTable({ products, onAdd }: StockTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.tableCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 text-start font-medium">
              {copy.product}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.quantity}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.minAlert}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.status}
            </th>
            <th scope="col" className="py-2 text-end font-medium">
              <span className="sr-only">{copy.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal">
                <span className="flex flex-col gap-1">
                  <Link
                    to={`/stock/${String(product.id)}`}
                    className="font-semibold text-ink hover:text-primary-strong hover:underline"
                  >
                    {product.name}
                  </Link>
                  <span className="text-muted">
                    <bdi dir="ltr">{product.product_code}</bdi>
                    {product.manufacturer === null ? null : ` · ${product.manufacturer}`}
                  </span>
                </span>
              </th>
              <td className="py-3 pe-4 text-md font-semibold text-ink tabular-nums">
                <span className="flex flex-col gap-1">
                  {product.stock_quantity}
                  {capabilities.units && <StockBreakdown parts={product.stock_breakdown} />}
                </span>
              </td>
              <td className="py-3 pe-4 text-muted tabular-nums">{product.min_stock_alert}</td>
              <td className="py-3 pe-4">
                <StockStatusPill quantity={product.stock_quantity} low={product.is_low_stock} />
              </td>
              <td className="py-3">
                <span className="flex justify-end gap-2">
                  <Link
                    to={`/stock/${String(product.id)}`}
                    aria-label={copy.movementsOf(product.name)}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    <History className="size-4" aria-hidden="true" />
                    {copy.movements}
                  </Link>
                  <Button
                    variant="soft"
                    size="sm"
                    aria-label={copy.addStockTo(product.name)}
                    onClick={() => {
                      onAdd({ id: product.id, name: product.name });
                    }}
                  >
                    <PackagePlus className="size-4" aria-hidden="true" />
                    {copy.addStock}
                  </Button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
