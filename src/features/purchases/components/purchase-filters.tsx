import { useState } from 'react';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import type { PurchaseFilters as Filters } from '../api/schemas';
import { purchasesCopy } from '../copy';

const copy = purchasesCopy.list;

interface PurchaseFiltersProps {
  filters: Filters;
  onChange: (changes: Partial<Filters>) => void;
}

/** Supplier (free text), purchase date range and status. */
export function PurchaseFilters({ filters, onChange }: PurchaseFiltersProps) {
  const [supplier, setSupplier] = useDebouncedText(filters.supplier, (text) => {
    onChange({ supplier: text });
  });
  // Dates and status show the choice at once; the URL follows.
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
        label={copy.supplier}
        type="search"
        value={supplier}
        onChange={(event) => {
          setSupplier(event.target.value);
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
        label={copy.status}
        value={shown.status}
        options={[
          { value: 'all', label: copy.statusAll },
          { value: 'final', label: copy.statusFinal },
          { value: 'cancelled', label: copy.statusCancelled },
        ]}
        onChange={(event) => {
          const status = event.target.value;
          change({ status: status === 'final' || status === 'cancelled' ? status : 'all' });
        }}
      />
    </div>
  );
}
