import { Plus, ScanBarcode } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { TextField } from '@/core/ui/field';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import { useFindProductByCode, useProductSearch } from '@/features/products/hooks/use-products';
import { purchasesCopy } from '../copy';
import { toLineProduct, type LineProduct } from './purchase-form-schema';

const copy = purchasesCopy.form;
const SHOWN_RESULTS = 6;

/** Adds a purchase line: search by name / code, or a barcode (or product code) then "إضافة". */
export function ProductPicker({ onPick }: { onPick: (product: LineProduct) => void }) {
  const [query, setQuery] = useState('');
  const [text, setText] = useDebouncedText(query, setQuery);
  const results = useProductSearch(query);
  const findByCode = useFindProductByCode();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>(undefined);
  const [looking, setLooking] = useState(false);

  const addByCode = async () => {
    const value = code.trim();
    if (value === '') return;
    setCodeError(undefined);
    setLooking(true);
    try {
      onPick(toLineProduct(await findByCode(value)));
      setCode('');
    } catch (error) {
      if (isApiError(error) && error.is(404)) setCodeError(copy.codeNotFound);
      else setCodeError(isApiError(error) ? error.message : ar.api.invalidResponse);
    } finally {
      setLooking(false);
    }
  };

  const items = results.data?.items.slice(0, SHOWN_RESULTS) ?? [];
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="flex flex-col gap-2">
        <TextField
          label={copy.search}
          type="search"
          placeholder={copy.searchHint}
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        {query !== '' && results.isSuccess && (
          <ul aria-label={copy.results} className="flex flex-col rounded-tile border border-border">
            {items.length === 0 ? (
              <li className="p-3 text-sm text-muted">{copy.noResults}</li>
            ) : (
              items.map((product) => (
                <li key={product.id} className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    aria-label={copy.addProduct(product.name)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm hover:bg-surface-alt"
                    onClick={() => {
                      onPick(toLineProduct(product));
                      setText('');
                      setQuery('');
                    }}
                  >
                    <span className="flex flex-col">
                      <span className="font-semibold text-ink">{product.name}</span>
                      <span className="text-muted">
                        <bdi dir="ltr">{product.product_code}</bdi> · {copy.stockNow(product.stock_quantity)}
                      </span>
                    </span>
                    <Plus className="size-4 text-primary-strong" aria-hidden="true" />
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <div className="flex items-end gap-2">
        <TextField
          className="flex-1"
          label={copy.code}
          dir="ltr"
          autoComplete="off"
          value={code}
          error={codeError}
          onChange={(event) => {
            setCode(event.target.value);
            setCodeError(undefined);
          }}
          onKeyDown={(event) => {
            // A scanner types the code then Enter: add it, don't submit the whole form.
            if (event.key === 'Enter') {
              event.preventDefault();
              void addByCode();
            }
          }}
        />
        <Button variant="secondary" loading={looking} onClick={() => void addByCode()}>
          {!looking && <ScanBarcode className="size-4" aria-hidden="true" />}
          {copy.addByCode}
        </Button>
      </div>
    </div>
  );
}
