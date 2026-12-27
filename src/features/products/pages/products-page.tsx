import { FolderInput, PackagePlus, SearchX } from 'lucide-react';
import { useState } from 'react';
import { capabilities } from '@/app/capabilities';
import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useCategoryTree } from '@/features/categories/hooks/use-category-tree';
import { PRODUCT_BULK_MAX } from '../api/schemas';
import { BulkMoveDialog } from '../components/bulk-move-dialog';
import { NeedsCompletionChips } from '../components/needs-completion-chips';
import { ProductFilters } from '../components/product-filters';
import { hasActiveFilters, useProductFilters } from '../components/product-filters-state';
import { ProductsTable } from '../components/products-table';
import { productsCopy } from '../copy';
import { useNeedsCompletionCounts, useProducts } from '../hooks/use-products';

const copy = productsCopy.list;
const bulk = productsCopy.bulk;

/** المنتجات والأسعار (Phase 2a): server-paginated table with filters kept in the URL. */
export function ProductsPage() {
  const { filters, update, clear } = useProductFilters();
  const categories = useCategoryTree();
  const products = useProducts(filters);
  const needsCounts = useNeedsCompletionCounts(filters, capabilities.needsCompletion);
  const filtered = hasActiveFilters(filters);
  // v14 "نقل إلى فئة": the selection survives paging and filtering, until moved or cleared.
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [moving, setMoving] = useState(false);
  const toggle = (ids: readonly number[], on: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };
  const tooMany = selected.size > PRODUCT_BULK_MAX;

  const addLink = (
    <Link to="/products/new" className={buttonVariants()}>
      <PackagePlus className="size-4" aria-hidden="true" />
      {copy.add}
    </Link>
  );

  let body;
  if (products.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  } else if (products.isError) {
    body = (
      <ErrorState
        message={isApiError(products.error) ? products.error.message : ar.api.invalidResponse}
        onRetry={() => void products.refetch()}
        retrying={products.isFetching}
      />
    );
  } else if (products.data.items.length === 0) {
    body = filtered ? (
      <EmptyState
        icon={SearchX}
        title={copy.noMatchTitle}
        description={copy.noMatchBody}
        action={
          <Button variant="secondary" size="sm" onClick={clear}>
            {copy.clearFilters}
          </Button>
        }
      />
    ) : (
      <EmptyState icon={PackagePlus} title={copy.emptyTitle} description={copy.emptyBody} action={addLink} />
    );
  } else {
    const { pagination } = products.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={products.isPlaceholderData || undefined}>
        <ProductsTable
          products={products.data.items}
          {...(categories.data ? { selection: { selected, onToggle: toggle } } : {})}
        />
        <Pagination
          label={copy.tableCaption}
          page={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          onChange={(page) => {
            update({ page });
          }}
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader title={copy.title} actions={addLink} />
      <Card className="flex flex-col gap-6">
        <ProductFilters filters={filters} categories={categories.data} onChange={update} />
        {capabilities.needsCompletion && (
          <NeedsCompletionChips
            value={filters.needs}
            counts={needsCounts.data}
            onChange={(needs) => {
              update({ needs });
            }}
          />
        )}
        {selected.size > 0 && (
          <div
            role="region"
            aria-label={bulk.selected(selected.size)}
            className="flex flex-wrap items-center gap-3 rounded-tile bg-sky-tint px-4 py-3"
          >
            <p className="text-sm font-semibold text-ink">{bulk.selected(selected.size)}</p>
            <p className="text-sm text-muted">
              {tooMany ? bulk.tooMany(PRODUCT_BULK_MAX) : bulk.selectedHint}
            </p>
            <div className="ms-auto flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelected(new Set());
                }}
              >
                {bulk.clear}
              </Button>
              <Button
                size="sm"
                disabled={tooMany}
                onClick={() => {
                  setMoving(true);
                }}
              >
                <FolderInput className="size-4" aria-hidden="true" />
                {bulk.move}
              </Button>
            </div>
          </div>
        )}
        {body}
      </Card>
      {categories.data && (
        <BulkMoveDialog
          open={moving}
          productIds={[...selected]}
          categories={categories.data}
          onClose={() => {
            setMoving(false);
          }}
          onMoved={() => {
            setMoving(false);
            setSelected(new Set());
          }}
        />
      )}
    </>
  );
}
