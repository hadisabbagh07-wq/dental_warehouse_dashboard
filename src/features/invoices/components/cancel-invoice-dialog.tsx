import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useToast } from '@/core/ui/use-toast';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useCancelInvoice, useVoidPayments } from '../hooks/use-invoices';
import { MoneyStack } from '@/core/ui/money-stack';
import { ReasonField } from './reason-field';
import { useActionError } from '@/core/ui/use-action-error';

const copy = invoicesCopy.actions;

interface CancelInvoiceDialogProps {
  invoice: Invoice;
  open: boolean;
  onClose: () => void;
}

/**
 * "إلغاء الفاتورة" (super admin, D5): names the invoice, the stock that comes back and the amount.
 * The server refuses while the invoice has payments or returns; its message is shown, and when
 * payments are left the dialog offers to void them first (`POST /payments/{id}/void`, same reason).
 * Nothing is retried.
 */
export function CancelInvoiceDialog({ invoice, open, onClose }: CancelInvoiceDialogProps) {
  const cancel = useCancelInvoice(invoice.id);
  const voids = useVoidPayments();
  const toast = useToast();
  const error = useActionError();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [voiding, setVoiding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const active = invoice.payments.filter((payment) => !payment.is_voided);
  const pending = cancel.isPending || voids.isPending;

  const close = () => {
    if (pending) return;
    error.reset();
    setReason('');
    setReasonError(undefined);
    setVoiding(false);
    setNotice(null);
    onClose();
  };

  const checkReason = () => {
    if (reason.trim() !== '') return true;
    setReasonError(copy.reasonRequired);
    return false;
  };

  const confirm = async () => {
    if (!checkReason()) return;
    error.reset();
    setNotice(null);
    try {
      const { message } = await cancel.mutateAsync(reason.trim());
      toast.success(message);
      close();
    } catch (failure) {
      error.take(failure, ['reason']);
    }
  };

  const voidAll = async () => {
    if (!checkReason()) return;
    try {
      await voids.mutateAsync({
        paymentIds: active.map((payment) => payment.payment_id),
        reason: reason.trim(),
      });
      error.reset();
      setVoiding(false);
      setNotice(copy.voidDone);
    } catch (failure) {
      error.take(failure, ['reason']);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={copy.cancelTitle(invoice.invoice_number)}
      description={copy.cancelBody}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-tile bg-surface-alt p-4 text-sm">
          <p className="font-semibold text-ink">{copy.cancelStock}</p>
          <ul className="flex flex-col gap-1">
            {invoice.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4 text-ink">
                <span>{item.product_name}</span>
                <bdi dir="ltr" className="font-semibold text-success-text tabular-nums">
                  +{item.quantity - item.returned_quantity}
                </bdi>
              </li>
            ))}
          </ul>
          <div className="flex items-start justify-between gap-4 border-t border-border pt-3">
            <span className="font-semibold text-ink">{copy.cancelAmount}</span>
            <MoneyStack value={invoice.totals.adjusted} strong />
          </div>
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
        {notice !== null && <Alert tone="info">{notice}</Alert>}
        {voiding && (
          <section
            aria-label={copy.voidTitle}
            className="flex flex-col gap-3 rounded-tile border border-border p-4 text-sm"
          >
            <h3 className="font-semibold text-ink">{copy.voidTitle}</h3>
            <p className="text-muted">{copy.voidBody}</p>
            <ul className="flex flex-col gap-1">
              {active.map((payment) => (
                <li key={payment.payment_id} className="flex justify-between gap-4 text-ink">
                  <span>{invoicesCopy.methods[payment.method] ?? payment.method}</span>
                  <MoneyStack value={payment.amount} />
                </li>
              ))}
            </ul>
            <div className="flex justify-end">
              <Button variant="danger" size="sm" loading={voids.isPending} onClick={() => void voidAll()}>
                {copy.voidConfirm(active.length)}
              </Button>
            </div>
          </section>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={pending} onClick={close}>
            {copy.keep}
          </Button>
          {error.refused && active.length > 0 && !voiding && (
            <Button
              variant="secondary"
              onClick={() => {
                setVoiding(true);
              }}
            >
              {copy.voidPayments(active.length)}
            </Button>
          )}
          <Button
            variant="danger"
            loading={cancel.isPending}
            disabled={error.refused || voids.isPending}
            onClick={() => void confirm()}
          >
            {copy.cancelConfirm(invoice.invoice_number)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
