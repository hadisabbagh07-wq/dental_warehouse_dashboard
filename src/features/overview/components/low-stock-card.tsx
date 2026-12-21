import { PackageCheck } from 'lucide-react';
import { Link } from 'react-router';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Pill } from '@/core/ui/pill';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useLowStock } from '@/features/products/hooks/use-low-stock';
import { overviewCopy } from '../copy';

const copy = overviewCopy.lowStock;
const LIMIT = 4;

/** "تنبيهات المخزون": `GET /products?low_stock=1`; the count is the server's pagination total. */
export function LowStockCard({ className }: { className?: string }) {
  const query = useLowStock(LIMIT);
  const page = query.data;

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title={copy.title}
        action={
          page && page.pagination.total > 0 && <Pill tone="warning">{copy.count(page.pagination.total)}</Pill>
        }
      />
      {query.isError && !page ? (
        <ErrorState
          message={query.error.message}
          retrying={query.isFetching}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : !page ? (
        <LoadingRegion>
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </LoadingRegion>
      ) : page.items.length === 0 ? (
        <EmptyState icon={PackageCheck} title={copy.title} description={copy.empty} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 desktop:flex desktop:flex-col" aria-label={copy.title}>
          {page.items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-tile border border-border p-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                <p className="truncate text-sm text-muted tabular-nums">
                  {copy.detail(item.product_code, item.min_stock_alert)}
                </p>
              </div>
              <p className="shrink-0 text-sm font-bold text-danger-text tabular-nums">
                {copy.left(item.stock_quantity)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <Link to="/stock" className={cn(buttonVariants({ variant: 'soft' }), 'mt-4 w-full')}>
        {copy.purchase}
      </Link>
    </Card>
  );
}
