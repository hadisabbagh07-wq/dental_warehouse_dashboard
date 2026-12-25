import { PackageSearch, SearchX } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { stockSections } from '@/app/layout/stock-sections';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { TextField } from '@/core/ui/field';
import { LinkTabs } from '@/core/ui/link-tabs';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import type { ProductFilters } from '@/features/products/api/schemas';
import { useProducts } from '@/features/products/hooks/use-products';
import { AdjustStockDialog, type AdjustTarget } from '../components/adjust-stock-dialog';
import { InventoryTiles } from '../components/inventory-tiles';
import { StockTable } from '../components/stock-table';
import { stockCopy } from '../copy';

const copy = stockCopy.page;

/** Search, low stock and page live in the URL (q, low, page). */
function useStockFilters() {
  const [params, setParams] = useSearchParams();
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  const filters: ProductFilters = {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    search: params.get('q') ?? '',
    categoryKey: '',
    subcategoryId: null,
    manufacturer: '',
    lowStock: params.get('low') === '1',
    active: 'all',
    needs: '',
  };
  const update = (changes: { search?: string; lowStock?: boolean; page?: number }) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (changes.search !== undefined) {
          if (changes.search === '') next.delete('q');
          else next.set('q', changes.search);
        }
        if (changes.lowStock !== undefined) {
          if (changes.lowStock) next.set('low', '1');
          else next.delete('low');
        }
        if (changes.page !== undefined && changes.page > 1) next.set('page', String(changes.page));
        else next.delete('page');
        return next;
      },
      { replace: changes.page === undefined },
    );
  };
  return { filters, update };
}

/** المخزون والمشتريات (Phase 4a): inventory summary, stock per product, add stock. */
export function StockPage() {
  const { filters, update } = useStockFilters();
  const products = useProducts(filters);
  const [adding, setAdding] = useState<AdjustTarget | null>(null);
  const [search, setSearch] = useDebouncedText(filters.search, (text) => {
    update({ search: text });
  });
  const [low, setLow] = useState(filters.lowStock);
  const [seenLow, setSeenLow] = useState(filters.lowStock);
  if (seenLow !== filters.lowStock) {
    setSeenLow(filters.lowStock);
    setLow(filters.lowStock);
  }
  const filtered = filters.search !== '' || filters.lowStock;

  let body;
  if (products.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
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
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              update({ search: '', lowStock: false });
            }}
          >
            {copy.clearFilters}
          </Button>
        }
      />
    ) : (
      <EmptyState icon={PackageSearch} title={copy.emptyTitle} description={copy.emptyBody} />
    );
  } else {
    const { pagination } = products.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={products.isPlaceholderData || undefined}>
        <StockTable products={products.data.items} onAdd={setAdding} />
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
      <PageHeader title={copy.title} />
      <LinkTabs label={ar.stockSections.label} tabs={stockSections} />
      <InventoryTiles />
      <Card className="flex flex-col gap-6">
        <div role="search" aria-label={copy.filtersLabel} className="flex items-end gap-6">
          <TextField
            className="w-80"
            label={copy.search}
            type="search"
            placeholder={copy.searchHint}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
          <CheckboxField
            className="pb-2"
            label={copy.lowStock}
            checked={low}
            onChange={(event) => {
              setLow(event.target.checked);
              update({ lowStock: event.target.checked });
            }}
          />
        </div>
        {body}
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
