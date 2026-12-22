import { useEffect, useRef, useState } from 'react';
import { capabilities } from '@/app/capabilities';
import { ar } from '@/core/i18n/ar';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import type { CategoryTree } from '@/features/categories/api/schemas';
import type { ProductFilters as Filters } from '../api/schemas';
import { productsCopy } from '../copy';

const copy = productsCopy.filters;

interface ProductFiltersProps {
  filters: Filters;
  categories: CategoryTree | undefined;
  onChange: (changes: Partial<Filters>) => void;
}

/** Text typed in a filter reaches the URL (and the server) after a short pause. */
function useDebouncedText(value: string, onCommit: (text: string) => void) {
  const [text, setText] = useState(value);
  // The URL changed from elsewhere (clear filters, back button): show it.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => {
      commit.current(text);
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value]);
  return [text, setText] as const;
}

/** Search, main category (6 keys), subcategory, manufacturer, status (BF-11) and low stock. */
export function ProductFilters({ filters, categories, onChange }: ProductFiltersProps) {
  const [search, setSearch] = useDebouncedText(filters.search, (text) => {
    onChange({ search: text });
  });
  const [maker, setMaker] = useDebouncedText(filters.manufacturer, (text) => {
    onChange({ manufacturer: text });
  });
  // Selects and the checkbox show the choice at once; the URL (a router navigation) follows.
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
  const main = categories?.find((c) => c.key === shown.categoryKey);

  return (
    <div
      role="search"
      aria-label={copy.label}
      className="grid grid-cols-3 items-end gap-4 desktop:grid-cols-6"
    >
      <TextField
        label={copy.search}
        type="search"
        placeholder={copy.searchHint}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <SelectField
        label={copy.mainCategory}
        value={shown.categoryKey}
        onChange={(event) => {
          change({ categoryKey: event.target.value, subcategoryId: null });
        }}
        options={[
          { value: '', label: ar.common.all },
          ...(categories ?? []).flatMap((c) => (c.key === null ? [] : [{ value: c.key, label: c.name }])),
        ]}
      />
      <SelectField
        label={copy.subcategory}
        value={shown.subcategoryId === null ? '' : String(shown.subcategoryId)}
        disabled={main === undefined || main.subcategories.length === 0}
        onChange={(event) => {
          const id = Number.parseInt(event.target.value, 10);
          change({ subcategoryId: Number.isNaN(id) ? null : id });
        }}
        options={[
          { value: '', label: copy.allSubcategories },
          ...(main?.subcategories ?? []).map((s) => ({ value: String(s.id), label: s.name })),
        ]}
      />
      <TextField
        label={copy.manufacturer}
        value={maker}
        onChange={(event) => {
          setMaker(event.target.value);
        }}
      />
      {capabilities.productStatusFilter && (
        <SelectField
          label={copy.status}
          value={shown.active}
          onChange={(event) => {
            const value = event.target.value;
            change({ active: value === 'active' || value === 'inactive' ? value : 'all' });
          }}
          options={[
            { value: 'all', label: ar.common.all },
            { value: 'active', label: productsCopy.status.active },
            { value: 'inactive', label: productsCopy.status.inactive },
          ]}
        />
      )}
      <CheckboxField
        label={copy.lowStock}
        checked={shown.lowStock}
        onChange={(event) => {
          change({ lowStock: event.target.checked });
        }}
      />
    </div>
  );
}
