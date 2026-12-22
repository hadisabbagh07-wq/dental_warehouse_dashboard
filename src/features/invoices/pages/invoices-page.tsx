import { ReceiptText, SearchX } from 'lucide-react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { InvoiceFilters } from '../components/invoice-filters';
import { hasInvoiceFilters, useInvoiceFilters } from '../components/invoice-filters-state';
import { InvoicesTable } from '../components/invoices-table';
import { invoicesCopy } from '../copy';
import { useInvoices } from '../hooks/use-invoices';

const copy = invoicesCopy.list;

/** الفواتير (Phase 5): every seller's invoices, newest first, server-paginated and filtered. */
export function InvoicesPage() {
  const { filters, update, clear } = useInvoiceFilters();
  const invoices = useInvoices(filters);

  let body;
  if (invoices.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  } else if (invoices.isError) {
    body = (
      <ErrorState
        message={isApiError(invoices.error) ? invoices.error.message : ar.api.invalidResponse}
        onRetry={() => void invoices.refetch()}
        retrying={invoices.isFetching}
      />
    );
  } else if (invoices.data.items.length === 0) {
    body = hasInvoiceFilters(filters) ? (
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
      <EmptyState icon={ReceiptText} title={copy.emptyTitle} description={copy.emptyBody} />
    );
  } else {
    const { pagination } = invoices.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={invoices.isPlaceholderData || undefined}>
        <InvoicesTable invoices={invoices.data.items} />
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
      <PageHeader title={copy.title} description={copy.description} />
      <Card className="flex flex-col gap-6">
        <InvoiceFilters filters={filters} onChange={update} />
        {body}
      </Card>
    </>
  );
}
