import { Plus, SearchX, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { CustomerListItem } from '../api/schemas';
import { CustomerDialog, type CustomerTarget } from '../components/customer-dialog';
import { CustomerFilters } from '../components/customer-filters';
import { hasCustomerFilters, useCustomerFilters } from '../components/customer-filters-state';
import { CustomersTable } from '../components/customers-table';
import { DeleteCustomerDialog } from '../components/delete-customer-dialog';
import { customersCopy } from '../copy';
import { useCustomers } from '../hooks/use-customers';

const copy = customersCopy.list;

/** الزبائن (Phase 6): search, type ([10]) and debt (BF-37) filters; add, edit and delete. */
export function CustomersPage() {
  const { filters, update, clear } = useCustomerFilters();
  const customers = useCustomers(filters);
  const navigate = useNavigate();
  const [editing, setEditing] = useState<CustomerTarget | null>(null);
  const [deleting, setDeleting] = useState<CustomerListItem | null>(null);

  let body;
  if (customers.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  } else if (customers.isError) {
    body = (
      <ErrorState
        message={isApiError(customers.error) ? customers.error.message : ar.api.invalidResponse}
        onRetry={() => void customers.refetch()}
        retrying={customers.isFetching}
      />
    );
  } else if (customers.data.items.length === 0) {
    body = hasCustomerFilters(filters) ? (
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
      <EmptyState icon={Users} title={copy.emptyTitle} description={copy.emptyBody} />
    );
  } else {
    const { pagination } = customers.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={customers.isPlaceholderData || undefined}>
        <CustomersTable
          customers={customers.data.items}
          onEdit={(customer) => {
            setEditing({ customer });
          }}
          onDelete={setDeleting}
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
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <Button
            onClick={() => {
              setEditing({ customer: null });
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {copy.add}
          </Button>
        }
      />
      <Card className="flex flex-col gap-6">
        <CustomerFilters filters={filters} onChange={update} />
        {body}
      </Card>
      <CustomerDialog
        target={editing}
        onClose={() => {
          setEditing(null);
        }}
        onSaved={(saved) => {
          if (editing?.customer === null) void navigate(`/customers/${String(saved.id)}`);
        }}
      />
      <DeleteCustomerDialog
        customer={deleting}
        onClose={() => {
          setDeleting(null);
        }}
      />
    </>
  );
}
