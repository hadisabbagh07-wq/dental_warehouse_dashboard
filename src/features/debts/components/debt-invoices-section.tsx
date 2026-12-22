import { Banknote, ReceiptText, SearchX } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { isApiError } from '@/core/api';
import { formatDate } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { TextField } from '@/core/ui/field';
import { MoneyStack } from '@/core/ui/money-stack';
import { Pagination } from '@/core/ui/pagination';
import { Pill } from '@/core/ui/pill';
import { SelectField } from '@/core/ui/select-field';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import type { DebtInvoice, DebtInvoiceFilters } from '../api/schemas';
import { debtsCopy } from '../copy';
import { useDebtInvoices } from '../hooks/use-debts';
import { PayInvoiceDialog } from './pay-invoice-dialog';

const copy = debtsCopy.invoices;
const SORTS = ['remaining', 'oldest', 'newest'] as const;
const INITIAL: DebtInvoiceFilters = { page: 1, customer: '', overdue: false, sort: 'remaining' };

/** "فواتير الدين": `GET /reports/debts`, with "تسجيل دفعة" on each invoice. */
export function DebtInvoicesSection() {
  const [filters, setFilters] = useState(INITIAL);
  const invoices = useDebtInvoices(filters);
  const [paying, setPaying] = useState<DebtInvoice | null>(null);
  const change = (changes: Partial<DebtInvoiceFilters>) => {
    setFilters((current) => ({ ...current, page: 1, ...changes }));
  };
  const [customer, setCustomer] = useDebouncedText(filters.customer, (text) => {
    change({ customer: text });
  });
  const filtered = filters.customer !== '' || filters.overdue;

  let body;
  if (invoices.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 5 }, (_, i) => (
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
  } else if (invoices.data.invoices.items.length === 0) {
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
              setCustomer('');
              setFilters(INITIAL);
            }}
          >
            {copy.clearFilters}
          </Button>
        }
      />
    ) : (
      <EmptyState icon={ReceiptText} title={copy.emptyTitle} description={copy.emptyBody} />
    );
  } else {
    const { items, pagination } = invoices.data.invoices;
    body = (
      <div className="flex flex-col gap-4" aria-busy={invoices.isPlaceholderData || undefined}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{copy.caption}</caption>
            <thead>
              <tr className="border-b border-border text-muted">
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.number}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.customer}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.dueDate}
                </th>
                <th scope="col" className="hidden py-2 pe-4 text-start font-medium desktop:table-cell">
                  {copy.total}
                </th>
                <th scope="col" className="py-2 pe-4 text-start font-medium">
                  {copy.remaining}
                </th>
                <th scope="col" className="py-2 text-end font-medium">
                  <span className="sr-only">{copy.payShort}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.invoice_id} className="border-b border-border last:border-b-0">
                  <th scope="row" className="py-3 pe-4 text-start font-normal whitespace-nowrap">
                    <span className="flex flex-col items-start gap-1">
                      <Link
                        to={`/invoices/${String(row.invoice_id)}`}
                        className="font-semibold text-ink hover:text-primary-strong hover:underline"
                      >
                        <bdi dir="ltr">{row.invoice_number}</bdi>
                      </Link>
                      <span className="text-muted">{formatDate(row.finalized_at)}</span>
                    </span>
                  </th>
                  <td className="py-3 pe-4">
                    {row.customer === null ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <Link
                        to={`/customers/${String(row.customer.id)}`}
                        className="text-ink hover:text-primary-strong hover:underline"
                      >
                        {row.customer.name}
                      </Link>
                    )}
                  </td>
                  <td className="py-3 pe-4">
                    <span className="flex flex-col items-start gap-1 whitespace-nowrap text-ink">
                      {row.due_date === null ? (
                        <span className="text-muted">{copy.noDueDate}</span>
                      ) : (
                        formatDate(row.due_date)
                      )}
                      {row.is_overdue && <Pill tone="danger">{copy.overduePill}</Pill>}
                    </span>
                  </td>
                  <td className="hidden py-3 pe-4 desktop:table-cell">
                    <span className="flex flex-col items-start gap-1">
                      <MoneyStack value={row.total} />
                      {row.payment_status !== 'unpaid' && (
                        <span className="text-muted">{row.payment_status_label}</span>
                      )}
                    </span>
                  </td>
                  <td className="py-3 pe-4">
                    <MoneyStack value={row.remaining} strong />
                  </td>
                  <td className="py-3 text-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={copy.pay(row.invoice_number)}
                      onClick={() => {
                        setPaying(row);
                      }}
                    >
                      <Banknote className="size-4" aria-hidden="true" />
                      {copy.payShort}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          label={copy.caption}
          page={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          onChange={(page) => {
            setFilters((current) => ({ ...current, page }));
          }}
        />
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-6">
      <div role="search" aria-label={copy.filtersLabel} className="grid grid-cols-3 items-end gap-4">
        <TextField
          label={copy.customer}
          type="search"
          value={customer}
          onChange={(event) => {
            setCustomer(event.target.value);
          }}
        />
        <SelectField
          label={copy.sort}
          value={filters.sort}
          options={[
            { value: 'remaining', label: copy.sortRemaining },
            { value: 'oldest', label: copy.sortOldest },
            { value: 'newest', label: copy.sortNewest },
          ]}
          onChange={(event) => {
            change({ sort: SORTS.find((sort) => sort === event.target.value) ?? 'remaining' });
          }}
        />
        <CheckboxField
          label={copy.overdueOnly}
          checked={filters.overdue}
          onChange={(event) => {
            change({ overdue: event.target.checked });
          }}
        />
      </div>
      {body}
      <PayInvoiceDialog
        invoice={paying}
        onClose={() => {
          setPaying(null);
        }}
      />
    </Card>
  );
}
