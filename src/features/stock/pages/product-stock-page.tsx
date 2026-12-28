import { ArrowRight, History, PackagePlus, PackageX } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useProduct } from '@/features/products/hooks/use-products';
import { AdjustStockDialog, type AdjustTarget } from '../components/adjust-stock-dialog';
import { MovementsTable } from '../components/movements-table';
import { StockStatusPill } from '../components/stock-bits';
import { stockCopy } from '../copy';
import { useStockMovements } from '../hooks/use-stock';
import { capabilities } from '@/app/capabilities';
import { StockBreakdown } from '@/core/ui/stock-breakdown';

const copy = stockCopy.product;

function Movements({ productId }: { productId: number }) {
  const [page, setPage] = useState(1);
  const movements = useStockMovements(productId, page);
  if (movements.isPending) {
    return (
      <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (movements.isError) {
    return (
      <ErrorState
        message={isApiError(movements.error) ? movements.error.message : ar.api.invalidResponse}
        onRetry={() => void movements.refetch()}
        retrying={movements.isFetching}
      />
    );
  }
  if (movements.data.items.length === 0) {
    return <EmptyState icon={History} title={copy.noMovementsTitle} description={copy.noMovementsBody} />;
  }
  const { pagination } = movements.data;
  return (
    <div className="flex flex-col gap-4" aria-busy={movements.isPlaceholderData || undefined}>
      <MovementsTable movements={movements.data.items} caption={copy.movements} />
      <Pagination
        label={copy.movements}
        page={pagination.current_page}
        lastPage={pagination.last_page}
        total={pagination.total}
        onChange={setPage}
      />
    </div>
  );
}

/** One product's stock (Phase 4a): quantity, alert level, movements (`GET /stock-movements`). */
export function ProductStockPage() {
  const id = Number.parseInt(useParams()['id'] ?? '', 10);
  const product = useProduct(id);
  const [adding, setAdding] = useState<AdjustTarget | null>(null);

  const back = (
    <Link to="/stock" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
      <ArrowRight className="size-4" aria-hidden="true" />
      {copy.back}
    </Link>
  );

  if (!Number.isSafeInteger(id) || (product.isError && isApiError(product.error) && product.error.is(404))) {
    return (
      <>
        <PageHeader title={copy.notFoundTitle} actions={back} />
        <Card>
          <EmptyState icon={PackageX} title={copy.notFoundTitle} description={copy.notFoundBody} />
        </Card>
      </>
    );
  }
  if (product.isPending) {
    return (
      <>
        <PageHeader title={stockCopy.page.title} actions={back} />
        <div role="status" aria-label={ar.states.loading} className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    );
  }
  if (product.isError) {
    return (
      <>
        <PageHeader title={stockCopy.page.title} actions={back} />
        <Card>
          <ErrorState
            message={isApiError(product.error) ? product.error.message : ar.api.invalidResponse}
            onRetry={() => void product.refetch()}
            retrying={product.isFetching}
          />
        </Card>
      </>
    );
  }

  const p = product.data;
  return (
    <>
      <PageHeader
        title={p.name}
        description={
          <span className="flex items-center gap-2">
            <bdi dir="ltr">{p.product_code}</bdi>
            {p.manufacturer === null ? null : (
              <>
                <span aria-hidden="true">·</span>
                {p.manufacturer}
              </>
            )}
          </span>
        }
        actions={
          <>
            {back}
            <Button
              onClick={() => {
                setAdding({ id: p.id, name: p.name });
              }}
            >
              <PackagePlus className="size-4" aria-hidden="true" />
              {stockCopy.page.addStock}
            </Button>
          </>
        }
      />
      <dl className="grid grid-cols-3 gap-4">
        <Tile className="flex flex-col gap-2">
          <dt className="text-sm font-semibold text-muted">{copy.quantity}</dt>
          <dd className="flex flex-col gap-1">
            <span className="flex items-center gap-3 text-2xl font-bold text-ink tabular-nums">
              {p.stock_quantity}
              <StockStatusPill quantity={p.stock_quantity} low={p.is_low_stock} />
            </span>
            {capabilities.units && <StockBreakdown parts={p.stock_breakdown} />}
          </dd>
        </Tile>
        <Tile className="flex flex-col gap-2">
          <dt className="text-sm font-semibold text-muted">{copy.minAlert}</dt>
          <dd className="text-2xl font-bold text-ink tabular-nums">{p.min_stock_alert}</dd>
        </Tile>
        <Tile className="flex flex-col gap-2">
          <dt className="text-sm font-semibold text-muted">{copy.code}</dt>
          <dd className="text-2xl font-bold text-ink">
            <bdi dir="ltr">{p.product_code}</bdi>
          </dd>
        </Tile>
      </dl>
      <Card>
        <CardHeader title={copy.movements} />
        <Movements productId={p.id} />
      </Card>
      <AdjustStockDialog
        product={adding}
        onClose={() => {
          setAdding(null);
        }}
      />
    </>
  );
}
