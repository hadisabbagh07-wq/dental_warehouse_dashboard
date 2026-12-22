import { PackagePlus, SearchX } from 'lucide-react';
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
import { ProductFilters } from '../components/product-filters';
import { hasActiveFilters, useProductFilters } from '../components/product-filters-state';
import { ProductsTable } from '../components/products-table';
import { productsCopy } from '../copy';
import { useProducts } from '../hooks/use-products';

const copy = productsCopy.list;

/** المنتجات والأسعار (Phase 2a): server-paginated table with filters kept in the URL. */
export function ProductsPage() {
  const { filters, update, clear } = useProductFilters();
  const categories = useCategoryTree();
  const products = useProducts(filters);
  const filtered = hasActiveFilters(filters);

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
        <ProductsTable products={products.data.items} />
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
        {body}
      </Card>
    </>
  );
}
