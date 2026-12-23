import { capabilities } from '@/app/capabilities';
import { Card, CardHeader } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Unavailable } from '@/core/ui/unavailable';
import { useMemo } from 'react';
import { daysSince, thisMonth } from '@/core/dates';
import { formatPercent } from '@/core/money';
import { twoInitials } from '@/core/utils/initial';
import { Money } from '@/core/ui/money';
import { useStagnantProducts, useTopProducts } from '@/features/reports/hooks/use-reports';
import { daysText, overviewCopy } from '../copy';
import { InitialsTile, ProductListCard, ProductRow } from './product-list-card';

const copy = overviewCopy.products;
const LIMIT = 4;
const STAGNANT_DAYS = 60;

/** "الأكثر مبيعاً": `GET /reports/top-products?sort=quantity`, this month. */
export function BestSellersCard() {
  const range = useMemo(() => thisMonth(new Date()), []);
  const query = useTopProducts(range, 'quantity', LIMIT);
  return (
    <ProductListCard
      title={copy.bestTitle}
      subtitle={copy.bestSubtitle}
      query={query}
      emptyTitle={copy.bestTitle}
      emptyText={copy.emptySales}
      renderRow={(row, index) => (
        <ProductRow
          key={row.product_id}
          tile={<InitialsTile text={twoInitials(row.product_name)} index={index} />}
          name={row.product_name}
          detail={
            <>
              {copy.bestDetail} <Money value={row.revenue.usd} currency="usd" />
            </>
          }
          value={<span className="text-ink">{copy.units(row.units_sold)}</span>}
        />
      )}
    />
  );
}

/** "الأكثر ربحاً": `GET /reports/top-products?sort=profit`, this month; profit is the server's. */
export function MostProfitableCard() {
  const range = useMemo(() => thisMonth(new Date()), []);
  const query = useTopProducts(range, 'profit', LIMIT);
  return (
    <ProductListCard
      title={copy.profitTitle}
      subtitle={copy.profitSubtitle}
      query={query}
      emptyTitle={copy.profitTitle}
      emptyText={copy.emptySales}
      renderRow={(row, index) => (
        <ProductRow
          key={row.product_id}
          tile={<InitialsTile text={twoInitials(row.product_name)} index={index + 3} />}
          name={row.product_name}
          detail={row.margin_percent === null ? '' : copy.margin(formatPercent(row.margin_percent))}
          value={
            <span className="text-success-text">
              <Money value={row.profit.total.usd} currency="usd" />
            </span>
          }
        />
      )}
    />
  );
}

/** "منتجات راكدة": no sale for 60+ days (fake-only until BF-21: a short note on the real API). */
export function StagnantProductsCard({ className }: { className?: string }) {
  if (!capabilities.stagnantProducts) {
    return (
      <Card className={cn('flex flex-col gap-4', className)}>
        <CardHeader title={copy.stagnantTitle} description={copy.stagnantSubtitle} />
        <Unavailable />
      </Card>
    );
  }
  return <StagnantProductsList className={className} />;
}

function StagnantProductsList({ className }: { className?: string | undefined }) {
  const now = useMemo(() => new Date(), []);
  const query = useStagnantProducts(STAGNANT_DAYS, LIMIT);
  return (
    <ProductListCard
      className={className}
      listClassName="grid grid-cols-2 gap-x-8 desktop:flex"
      title={copy.stagnantTitle}
      subtitle={copy.stagnantSubtitle}
      query={query}
      emptyTitle={copy.stagnantTitle}
      emptyText={copy.emptyStagnant}
      renderRow={(row, index) => (
        <ProductRow
          key={row.product.id}
          tile={<InitialsTile text={twoInitials(row.product.name)} index={index} neutral />}
          name={row.product.name}
          detail={
            row.last_sold_at === null
              ? copy.neverSold
              : copy.lastSold(daysText(daysSince(row.last_sold_at, now)))
          }
          value={<span className="text-warning-text">{copy.inStock(row.stock_quantity)}</span>}
        />
      )}
    />
  );
}
