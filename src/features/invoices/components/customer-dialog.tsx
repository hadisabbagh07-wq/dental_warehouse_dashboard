import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import { useToast } from '@/core/ui/use-toast';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useCustomerSearch, useUpdateInvoice } from '../hooks/use-invoices';
import { ReasonField } from './reason-field';
import { useActionError } from '@/core/ui/use-action-error';

const copy = invoicesCopy.actions;

/**
 * `PATCH /invoices/{id}`: change the customer and / or the notes, with a reason. Taking the
 * customer off is not offered (handoff "Also open": `customer_id: null`).
 */
export function CustomerDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const mutation = useUpdateInvoice(invoice.id);
  const toast = useToast();
  const error = useActionError();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useDebouncedText('', setSearch);
  const results = useCustomerSearch(search.trim());
  const [customer, setCustomer] = useState(invoice.customer);
  const [notes, setNotes] = useState(invoice.notes ?? '');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();

  const close = () => {
    if (!mutation.isPending) onClose();
  };

  const save = async () => {
    if (reason.trim() === '') {
      setReasonError(copy.reasonRequired);
      return;
    }
    error.reset();
    const customerChanged = customer !== null && customer.id !== invoice.customer?.id;
    const notesChanged = notes.trim() !== (invoice.notes ?? '');
    try {
      const { message } = await mutation.mutateAsync({
        ...(customerChanged ? { customer_id: customer.id } : {}),
        ...(notesChanged ? { notes: notes.trim() } : {}),
        reason: reason.trim(),
      });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['notes', 'reason']);
    }
  };

  return (
    <Dialog
      open
      onClose={close}
      title={copy.editCustomerTitle(invoice.invoice_number)}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 rounded-tile bg-surface-alt p-4 text-sm">
          <span className="text-muted">{copy.chosenCustomer}</span>
          <span className="font-semibold text-ink">
            {customer === null ? invoicesCopy.details.walkIn : customer.name}
          </span>
        </div>
        <TextField
          label={copy.customerSearch}
          type="search"
          placeholder={copy.customerSearchHint}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        {search.trim() !== '' && (results.data?.length ?? 0) > 0 && (
          <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {(results.data ?? []).map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={customer?.id === option.id}
                  className="flex w-full items-center justify-between gap-4 rounded-control px-3 py-2 text-start text-sm hover:bg-surface-alt aria-pressed:bg-sky-tint"
                  onClick={() => {
                    setCustomer({ ...option });
                  }}
                >
                  <span className="font-semibold text-ink">{option.name}</span>
                  <span className="text-muted">{option.shop_name ?? option.phone}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <TextField
          label={invoicesCopy.details.notes}
          value={notes}
          maxLength={500}
          error={error.field('notes')}
          onChange={(event) => {
            setNotes(event.target.value);
          }}
        />
        <ReasonField
          value={reason}
          error={reasonError ?? error.field('reason')}
          onChange={(value) => {
            setReason(value);
            setReasonError(undefined);
          }}
        />
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={mutation.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button loading={mutation.isPending} disabled={error.refused} onClick={() => void save()}>
            {copy.saveCustomer}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
