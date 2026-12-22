import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { useToast } from '@/core/ui/use-toast';
import type { Invoice, InvoiceItem } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useRemoveInvoiceLine, useSetLineQuantity } from '../hooks/use-invoices';
import { typedCount } from './line-helpers';
import { MoneyStack } from '@/core/ui/money-stack';
import { ReasonField } from './reason-field';
import { useActionError } from '@/core/ui/use-action-error';

const copy = invoicesCopy.actions;

interface LineDialogProps {
  invoice: Invoice;
  item: InvoiceItem;
  onClose: () => void;
}

/** `PATCH /invoices/{id}/items/{item}`: the new quantity and its stock effect (counts, not money). */
export function QuantityDialog({ invoice, item, onClose }: LineDialogProps) {
  const mutation = useSetLineQuantity(invoice.id);
  const toast = useToast();
  const error = useActionError();
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [reason, setReason] = useState('');
  const [local, setLocal] = useState<{ quantity?: string | undefined; reason?: string | undefined }>({});
  const min = Math.max(1, item.returned_quantity);
  const count = typedCount(quantity);
  const diff = count === null ? null : count - item.quantity;

  const close = () => {
    if (!mutation.isPending) onClose();
  };

  const save = async () => {
    const problems: { quantity?: string | undefined; reason?: string | undefined } = {};
    if (count === null || count < min)
      problems.quantity = item.returned_quantity > 0 ? copy.quantityMin(min) : copy.quantityInvalid;
    if (reason.trim() === '') problems.reason = copy.reasonRequired;
    setLocal(problems);
    if (count === null || problems.quantity !== undefined || problems.reason !== undefined) return;
    error.reset();
    try {
      const { message } = await mutation.mutateAsync({
        item: item.id,
        quantity: count,
        reason: reason.trim(),
      });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['quantity', 'reason']);
    }
  };

  let effect: string | null = null;
  if (diff !== null && count !== null && count >= min) {
    effect =
      diff > 0
        ? copy.quantityEffectMore(diff)
        : diff < 0
          ? copy.quantityEffectLess(-diff)
          : copy.quantityEffectSame;
  }

  return (
    <Dialog
      open
      onClose={close}
      title={copy.quantityTitle(item.product_name, invoice.invoice_number)}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <TextField
          label={copy.quantity}
          inputMode="numeric"
          dir="ltr"
          value={quantity}
          error={local.quantity ?? error.field('quantity')}
          onChange={(event) => {
            setQuantity(event.target.value);
            setLocal((current) => ({ reason: current.reason }));
          }}
        />
        {effect !== null && (
          <p className="rounded-tile bg-surface-alt p-4 text-sm text-ink">
            {effect} {diff !== 0 && copy.quantityTotalNote}
          </p>
        )}
        <ReasonField
          value={reason}
          error={local.reason ?? error.field('reason')}
          onChange={(value) => {
            setReason(value);
            setLocal((current) => ({ quantity: current.quantity }));
          }}
        />
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={mutation.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={error.refused || diff === 0}
            onClick={() => void save()}
          >
            {copy.saveQuantity}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** `DELETE /invoices/{id}/items/{item}` ([fake-only]): names the product, the stock and the amount. */
export function RemoveLineDialog({ invoice, item, onClose }: LineDialogProps) {
  const mutation = useRemoveInvoiceLine(invoice.id);
  const toast = useToast();
  const error = useActionError();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();

  const close = () => {
    if (!mutation.isPending) onClose();
  };

  const remove = async () => {
    if (reason.trim() === '') {
      setReasonError(copy.reasonRequired);
      return;
    }
    error.reset();
    try {
      const { message } = await mutation.mutateAsync({ item: item.id, reason: reason.trim() });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['reason']);
    }
  };

  return (
    <Dialog
      open
      onClose={close}
      title={copy.removeTitle(item.product_name, invoice.invoice_number)}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4 rounded-tile bg-surface-alt p-4 text-sm">
          <span className="text-ink">{copy.removeEffect(item.quantity)}</span>
          <MoneyStack value={item.adjusted_line_total} strong />
        </div>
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
          <Button
            variant="danger"
            loading={mutation.isPending}
            disabled={error.refused}
            onClick={() => void remove()}
          >
            {copy.removeConfirm(item.product_name)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
