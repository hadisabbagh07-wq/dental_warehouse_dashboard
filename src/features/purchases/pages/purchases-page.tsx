import { FilePlus2, SearchX } from 'lucide-react';
import { Link } from 'react-router';
import { stockSections } from '@/app/layout/stock-sections';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card } from '@/core/ui/card';
import { LinkTabs } from '@/core/ui/link-tabs';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { PurchaseFilters } from '../components/purchase-filters';
import { hasPurchaseFilters, usePurchaseFilters } from '../components/purchase-filters-state';
import { PurchasesTable } from '../components/purchases-table';
import { purchasesCopy } from '../copy';
import { usePurchases } from '../hooks/use-purchases';

const copy = purchasesCopy.list;

/** فواتير الشراء (Phase 4b): server-paginated list with supplier, date and status filters. */
export function PurchasesPage() {
  const { filters, update, clear } = usePurchaseFilters();
  const purchases = usePurchases(filters);

  const addLink = (
    <Link to="/stock/purchases/new" className={buttonVariants()}>
      <FilePlus2 className="size-4" aria-hidden="true" />
      {copy.add}
    </Link>
  );

  let body;
  if (purchases.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  } else if (purchases.isError) {
    body = (
      <ErrorState
        message={isApiError(purchases.error) ? purchases.error.message : ar.api.invalidResponse}
        onRetry={() => void purchases.refetch()}
        retrying={purchases.isFetching}
      />
    );
  } else if (purchases.data.items.length === 0) {
    body = hasPurchaseFilters(filters) ? (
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
      <EmptyState icon={FilePlus2} title={copy.emptyTitle} description={copy.emptyBody} action={addLink} />
    );
  } else {
    const { pagination } = purchases.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={purchases.isPlaceholderData || undefined}>
        <PurchasesTable purchases={purchases.data.items} />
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
      <LinkTabs label={ar.stockSections.label} tabs={stockSections} />
      <Card className="flex flex-col gap-6">
        <PurchaseFilters filters={filters} onChange={update} />
        {body}
      </Card>
    </>
  );
}
