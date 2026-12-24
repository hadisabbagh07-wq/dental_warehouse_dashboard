import { Link } from 'react-router';
import { COST_PRICE_NAME } from '@/core/pricing';
import { buttonVariants } from '@/core/ui/button-variants';
import type { Product } from '../api/schemas';
import { productsCopy } from '../copy';
import { categoryPath } from './category-path';
import { ActivePill, CostPrice, ProductThumb, SellingPrices, StockCell } from './product-bits';

const copy = productsCopy.list;

/** Products table: one row per product, the name links to its page. */
export function ProductsTable({ products }: { products: readonly Product[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.tableCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 text-start font-medium">
              {copy.product}
            </th>
            <th scope="col" className="hidden py-2 text-start font-medium desktop:table-cell">
              {copy.category}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.sellingPrices}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {COST_PRICE_NAME}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.stock}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.status}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              <span className="sr-only">{copy.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id} className="border-b border-border align-top last:border-b-0">
              <th scope="row" className="min-w-56 py-3 pe-4 text-start font-normal">
                <span className="flex items-start gap-3">
                  <ProductThumb product={product} />
                  <span className="flex flex-col gap-1">
                    <Link
                      to={`/products/${String(product.id)}`}
                      className="font-semibold text-ink hover:text-primary-strong hover:underline"
                    >
                      {product.name}
                    </Link>
                    <span className="text-muted">
                      <bdi dir="ltr">{product.product_code}</bdi>
                      {product.manufacturer === null ? null : ` · ${product.manufacturer}`}
                    </span>
                    {/* At 1024 the category column is hidden: the path sits under the name. */}
                    <span className="text-muted desktop:hidden">{categoryPath(product.category)}</span>
                  </span>
                </span>
              </th>
              <td className="hidden py-3 pe-4 text-ink desktop:table-cell">
                {categoryPath(product.category)}
              </td>
              <td className="py-3 pe-4">
                <SellingPrices product={product} />
              </td>
              <td className="py-3 pe-4">
                <CostPrice product={product} />
              </td>
              <td className="py-3 pe-4">
                <StockCell product={product} />
              </td>
              <td className="py-3 pe-4">
                <ActivePill active={product.is_active} />
              </td>
              <td className="py-3 text-end">
                <Link
                  to={`/products/${String(product.id)}/edit`}
                  aria-label={copy.edit(product.name)}
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  {copy.editShort}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
