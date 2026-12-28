import { Package } from 'lucide-react';
import { ar } from '@/core/i18n/ar';
import { Money } from '@/core/ui/money';
import { Pill } from '@/core/ui/pill';
import { cn } from '@/core/ui/cn';
import { usePriceNames } from '@/features/categories/hooks/use-price-names';
import type { Product } from '../api/schemas';
import { productsCopy } from '../copy';
import { knownPrice } from './known-price';
import { capabilities } from '@/app/capabilities';
import { StockBreakdown } from '@/core/ui/stock-breakdown';

/** "غير محدد": a price the server doesn't know yet (amount 0), never shown as 0. */
export function UnknownPrice() {
  return <span className="font-semibold text-warning-text">{productsCopy.unknownPrice}</span>;
}

/** Product photo, or a package icon when there is none. Decorative: the name is next to it. */
export function ProductThumb({ product, size = 'sm' }: { product: Product; size?: 'sm' | 'lg' }) {
  const box = size === 'sm' ? 'size-10 rounded-control' : 'size-32 rounded-tile';
  return product.image_url === null ? (
    <span className={cn('flex shrink-0 items-center justify-center bg-sky-tint text-primary-strong', box)}>
      <Package className={size === 'sm' ? 'size-5' : 'size-10'} aria-hidden="true" />
    </span>
  ) : (
    <img src={product.image_url} alt="" className={cn('shrink-0 border border-border object-cover', box)} />
  );
}

/** The two selling prices, named by the main category's labels (v14; key table as fallback), USD + SYP. */
export function SellingPrices({ product }: { product: Product }) {
  const names = usePriceNames()(product.category);
  return (
    <dl className="flex flex-col gap-1">
      {(['first', 'second'] as const).map((tier) => {
        const price = knownPrice(product, tier);
        return (
          <div key={tier} className="flex items-baseline gap-2">
            <dt className="w-12 shrink-0 text-muted">{names[tier]}</dt>
            {price ? (
              <>
                <dd className="font-bold whitespace-nowrap text-ink">
                  <Money value={price.usd} currency="usd" />
                </dd>
                {/* SYP from desktop width up; at 1024 the table keeps USD only (details page has both). */}
                <dd className="hidden whitespace-nowrap text-muted desktop:block">
                  <Money value={price.syp} currency="syp" />
                </dd>
              </>
            ) : (
              <dd className="whitespace-nowrap">
                <UnknownPrice />
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

/** "سعر التكلفة" (super admin only). Not known → "غير محدد"; not sent → "—". */
export function CostPrice({ product }: { product: Product }) {
  const cost = knownPrice(product, 'cost');
  if (cost === null) return <UnknownPrice />;
  if (!cost) return <span className="text-muted">{ar.common.none}</span>;
  return (
    <span className="flex flex-col whitespace-nowrap">
      <span className="font-bold text-ink">
        <Money value={cost.usd} currency="usd" />
      </span>
      <span className="hidden text-muted desktop:inline">
        <Money value={cost.syp} currency="syp" />
      </span>
    </span>
  );
}

export function ActivePill({ active }: { active: boolean }) {
  return (
    <Pill tone={active ? 'success' : 'neutral'}>
      {active ? productsCopy.status.active : productsCopy.status.inactive}
    </Pill>
  );
}

export function StockCell({ product }: { product: Product }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex items-center gap-2">
        <span className="font-bold text-ink tabular-nums">{product.stock_quantity}</span>
        {product.is_low_stock && <Pill tone="warning">{productsCopy.list.lowStock}</Pill>}
      </span>
      {capabilities.units && <StockBreakdown parts={product.stock_breakdown} />}
      <span className="text-muted">{productsCopy.list.lowStockOf(product.min_stock_alert)}</span>
    </span>
  );
}
