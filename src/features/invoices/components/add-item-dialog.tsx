import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import { useToast } from '@/core/ui/use-toast';
import { useProductSearch } from '@/features/products/hooks/use-products';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useAddInvoiceItem } from '../hooks/use-invoices';
import { ReasonField } from './reason-field';
import { typedCount } from './line-helpers';
import { useActionError } from '@/core/ui/use-action-error';

const copy = invoicesCopy.actions;

/** `POST /invoices/{id}/items`: pick a product, a quantity and a reason; the server prices it. */
export function AddItemDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const mutation = useAddInvoiceItem(invoice.id);
  const toast = useToast();
  const error = useActionError();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useDebouncedText('', setSearch);
  const results = useProductSearch(search);
  const [product, setProduct] = useState<{ id: number; name: string } | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [local, setLocal] = useState<Record<string, string>>({});
  const count = typedCount(quantity);

  const close = () => {
    if (!mutation.isPending) onClose();
  };

  const save = async () => {
    const problems: Record<string, string> = {};
    if (product === null) problems['product'] = copy.chooseProductFirst;
    if (count === null || count < 1) problems['quantity'] = copy.quantityInvalid;
    if (reason.trim() === '') problems['reason'] = copy.reasonRequired;
    setLocal(problems);
    if (product === null || count === null || Object.values(problems).some((text) => text !== '')) return;
    error.reset();
    try {
      const { message } = await mutation.mutateAsync({
        product_id: product.id,
        quantity: count,
        reason: reason.trim(),
      });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['quantity', 'reason']);
    }
  };

  return (
    <Dialog
      open
      onClose={close}
      title={copy.addItemTitle(invoice.invoice_number)}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <TextField
          label={copy.productSearch}
          type="search"
          placeholder={copy.productSearchHint}
          value={query}
          error={local['product'] === '' ? undefined : local['product']}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        {search !== '' && (results.data?.items.length ?? 0) > 0 && (
          <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {(results.data?.items ?? []).map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={product?.id === option.id}
                  className="flex w-full items-center justify-between gap-4 rounded-control px-3 py-2 text-start text-sm hover:bg-surface-alt aria-pressed:bg-sky-tint"
                  onClick={() => {
                    setProduct({ id: option.id, name: option.name });
                    setLocal((current) => ({ ...current, product: '' }));
                  }}
                >
                  <span className="font-semibold text-ink">{option.name}</span>
                  <span className="text-muted">{copy.inStock(option.stock_quantity)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <TextField
          label={copy.quantity}
          inputMode="numeric"
          dir="ltr"
          value={quantity}
          error={local['quantity'] ?? error.field('quantity')}
          onChange={(event) => {
            setQuantity(event.target.value);
          }}
        />
        {product !== null && count !== null && count > 0 && (
          <p className="rounded-tile bg-surface-alt p-4 text-sm text-ink">
            {copy.addEffect(product.name, count)}
          </p>
        )}
        <ReasonField value={reason} error={local['reason'] ?? error.field('reason')} onChange={setReason} />
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={mutation.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button loading={mutation.isPending} disabled={error.refused} onClick={() => void save()}>
            {copy.saveAdd}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
