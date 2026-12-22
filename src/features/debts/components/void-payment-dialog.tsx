import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { Money } from '@/core/ui/money';
import { useActionError } from '@/core/ui/use-action-error';
import { useToast } from '@/core/ui/use-toast';
import type { Payment } from '../api/schemas';
import { debtsCopy } from '../copy';
import { useVoidPayment } from '../hooks/use-debts';

const copy = debtsCopy.voidPayment;

interface VoidPaymentDialogProps {
  payment: Payment | null;
  onClose: () => void;
}

/** "إلغاء الدفعة" (super admin, `POST /payments/{id}/void`): a reason is required. Never retried. */
export function VoidPaymentDialog({ payment, onClose }: VoidPaymentDialogProps) {
  const mutation = useVoidPayment();
  const toast = useToast();
  const error = useActionError();
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const [shown, setShown] = useState(payment);
  if (payment !== null && payment !== shown) {
    setShown(payment);
    setReason('');
    setMissing(false);
    error.reset();
  }

  const close = () => {
    if (mutation.isPending) return;
    error.reset();
    onClose();
  };

  const confirm = async () => {
    if (!shown) return;
    if (reason.trim() === '') {
      setMissing(true);
      return;
    }
    error.reset();
    try {
      const { message } = await mutation.mutateAsync({ paymentId: shown.id, reason: reason.trim() });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['reason']);
    }
  };

  const id = shown?.id ?? 0;
  return (
    <Dialog
      open={payment !== null}
      onClose={close}
      title={copy.title(id)}
      description={copy.body}
      closeLabel={ar.common.close}
    >
      {shown && (
        <div className="flex flex-col gap-4">
          {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
          <dl className="grid grid-cols-2 gap-4 rounded-tile bg-surface-alt p-4 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="text-muted">{copy.customer}</dt>
              <dd className="font-semibold text-ink">{shown.customer?.name ?? '—'}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted">{copy.amount}</dt>
              <dd className="font-semibold text-ink">
                <Money value={shown.amount} currency={shown.currency === 'syp' ? 'syp' : 'usd'} />
              </dd>
            </div>
            <div className="col-span-2 flex flex-col gap-1">
              <dt className="text-muted">{copy.invoices}</dt>
              <dd className="flex flex-wrap gap-2 font-semibold text-ink">
                {shown.allocations.map((allocation) => (
                  <bdi key={allocation.invoice_id} dir="ltr">
                    {allocation.invoice_number}
                  </bdi>
                ))}
              </dd>
            </div>
          </dl>
          <TextField
            label={copy.reason}
            hint={copy.reasonHint}
            required
            value={reason}
            maxLength={255}
            error={missing ? copy.reasonRequired : error.field('reason')}
            onChange={(event) => {
              setReason(event.target.value);
              setMissing(false);
            }}
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" disabled={mutation.isPending} onClick={close}>
              {copy.keep}
            </Button>
            <Button
              variant="danger"
              loading={mutation.isPending}
              disabled={error.refused}
              onClick={() => void confirm()}
            >
              {copy.confirm(id)}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
