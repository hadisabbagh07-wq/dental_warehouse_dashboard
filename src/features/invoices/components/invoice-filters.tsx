import { useState } from 'react';
import { capabilities } from '@/app/capabilities';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import type { InvoiceFilters as Filters } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useSellers } from '../hooks/use-invoices';

const copy = invoicesCopy.list;
const STATUSES = ['all', 'final', 'replaced', 'cancelled'] as const;
const PAYMENTS = ['all', 'paid', 'unpaid', 'partial', 'debt'] as const;

interface InvoiceFiltersProps {
  filters: Filters;
  onChange: (changes: Partial<Filters>) => void;
}

/** Number, customer, seller, status; date range and payment status where the server has them (BF-04). */
export function InvoiceFilters({ filters, onChange }: InvoiceFiltersProps) {
  const sellers = useSellers();
  const [number, setNumber] = useDebouncedText(filters.number, (text) => {
    onChange({ number: text });
  });
  const [customer, setCustomer] = useDebouncedText(filters.customer, (text) => {
    onChange({ customer: text });
  });
  // Selects and dates show the choice at once; the URL follows.
  const [shown, setShown] = useState(filters);
  const [seen, setSeen] = useState(JSON.stringify(filters));
  if (seen !== JSON.stringify(filters)) {
    setSeen(JSON.stringify(filters));
    setShown(filters);
  }
  const change = (changes: Partial<Filters>) => {
    setShown((current) => ({ ...current, ...changes }));
    onChange(changes);
  };
  return (
    <div role="search" aria-label={copy.filtersLabel} className="grid grid-cols-4 items-end gap-4">
      <TextField
        label={copy.number}
        type="search"
        dir="ltr"
        value={number}
        onChange={(event) => {
          setNumber(event.target.value);
        }}
      />
      <TextField
        label={copy.customer}
        type="search"
        value={customer}
        onChange={(event) => {
          setCustomer(event.target.value);
        }}
      />
      <SelectField
        label={copy.seller}
        value={shown.seller}
        options={[
          { value: '', label: copy.sellerAll },
          ...(sellers.data ?? []).map((seller) => ({ value: String(seller.id), label: seller.name })),
        ]}
        onChange={(event) => {
          change({ seller: event.target.value });
        }}
      />
      <SelectField
        label={copy.status}
        value={shown.status}
        options={[
          { value: 'all', label: copy.statusAll },
          { value: 'final', label: copy.statusFinal },
          { value: 'replaced', label: copy.statusReplaced },
          { value: 'cancelled', label: copy.statusCancelled },
        ]}
        onChange={(event) => {
          change({ status: STATUSES.find((status) => status === event.target.value) ?? 'all' });
        }}
      />
      <TextField
        label={copy.from}
        type="date"
        value={shown.from}
        max={shown.to === '' ? undefined : shown.to}
        onChange={(event) => {
          change({ from: event.target.value });
        }}
      />
      <TextField
        label={copy.to}
        type="date"
        value={shown.to}
        min={shown.from === '' ? undefined : shown.from}
        onChange={(event) => {
          change({ to: event.target.value });
        }}
      />
      <SelectField
        label={copy.payment}
        value={shown.payment}
        options={[
          { value: 'all', label: copy.paymentAll },
          { value: 'paid', label: copy.paymentPaid },
          { value: 'unpaid', label: copy.paymentUnpaid },
          { value: 'partial', label: copy.paymentPartial },
          // v15 (BF-46): unpaid and partly paid in one list.
          ...(capabilities.allDebtsFilter ? [{ value: 'debt', label: copy.paymentDebt }] : []),
        ]}
        onChange={(event) => {
          change({ payment: PAYMENTS.find((payment) => payment === event.target.value) ?? 'all' });
        }}
      />
    </div>
  );
}
