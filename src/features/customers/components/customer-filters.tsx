import { useState } from 'react';
import { capabilities } from '@/app/capabilities';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import { CUSTOMER_TYPES, type CustomerFilters as Filters } from '../api/schemas';
import { customersCopy } from '../copy';

const copy = customersCopy.list;
const DEBTS = ['all', 'with', 'without'] as const;

interface CustomerFiltersProps {
  filters: Filters;
  onChange: (changes: Partial<Filters>) => void;
}

/** Search (name, shop, phone); type ([10]) and debt (BF-37) where the server has them. */
export function CustomerFilters({ filters, onChange }: CustomerFiltersProps) {
  const [search, setSearch] = useDebouncedText(filters.search, (text) => {
    onChange({ search: text });
  });
  // Selects show the choice at once; the URL follows.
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
    <div role="search" aria-label={copy.filtersLabel} className="grid grid-cols-3 items-end gap-4">
      <TextField
        label={copy.search}
        hint={copy.searchHint}
        type="search"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      {capabilities.customerType && (
        <SelectField
          label={copy.type}
          value={shown.type}
          options={[
            { value: 'all', label: copy.typeAll },
            ...CUSTOMER_TYPES.map((type) => ({ value: type, label: customersCopy.types[type] })),
          ]}
          onChange={(event) => {
            change({ type: CUSTOMER_TYPES.find((type) => type === event.target.value) ?? 'all' });
          }}
        />
      )}
      {capabilities.customerDebt && (
        <SelectField
          label={copy.debt}
          value={shown.debt}
          options={[
            { value: 'all', label: copy.debtAll },
            { value: 'with', label: copy.debtWith },
            { value: 'without', label: copy.debtWithout },
          ]}
          onChange={(event) => {
            change({ debt: DEBTS.find((debt) => debt === event.target.value) ?? 'all' });
          }}
        />
      )}
    </div>
  );
}
