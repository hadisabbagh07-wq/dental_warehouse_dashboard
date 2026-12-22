import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { Money } from '@/core/ui/money';
import { MoneyStack } from '@/core/ui/money-stack';
import { Segmented } from '@/core/ui/segmented';
import { SelectField } from '@/core/ui/select-field';
import { useActionError } from '@/core/ui/use-action-error';
import { useToast } from '@/core/ui/use-toast';
import type { DebtInvoice } from '../api/schemas';
import { debtsCopy } from '../copy';
import { usePayInvoice } from '../hooks/use-debts';

const copy = debtsCopy.pay;
type Method = 'cash' | 'card' | 'bank_transfer';
const METHODS: readonly Method[] = ['cash', 'card', 'bank_transfer'];

interface PayInvoiceDialogProps {
  invoice: DebtInvoice | null;
  onClose: () => void;
}

/**
 * "تسجيل دفعة" on one invoice (`POST /invoices/{id}/payments`): always the whole remaining amount,
 * the server's own figure in the chosen currency (no partial payment, D9). Never retried.
 */
export function PayInvoiceDialog({ invoice, onClose }: PayInvoiceDialogProps) {
  const pay = usePayInvoice();
  const toast = useToast();
  const error = useActionError();
  const [currency, setCurrency] = useState<'usd' | 'syp'>('usd');
  const [method, setMethod] = useState<Method>('cash');
  const [note, setNote] = useState('');
  // The content stays while the dialog closes.
  const [shown, setShown] = useState(invoice);
  if (invoice !== null && invoice !== shown) {
    setShown(invoice);
    setCurrency('usd');
    setMethod('cash');
    setNote('');
    error.reset();
  }

  const close = () => {
    if (pay.isPending) return;
    error.reset();
    onClose();
  };

  const save = async () => {
    if (!shown) return;
    error.reset();
    try {
      const { message } = await pay.mutateAsync({
        invoiceId: shown.invoice_id,
        request: {
          amount: shown.remaining[currency],
          currency,
          method,
          ...(note.trim() === '' ? {} : { note: note.trim() }),
        },
      });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['currency', 'method', 'note']);
    }
  };

  const number = shown?.invoice_number ?? '';
  return (
    <Dialog
      open={invoice !== null}
      onClose={close}
      title={copy.title(number)}
      description={copy.body(shown?.customer?.name ?? '')}
      closeLabel={ar.common.close}
    >
      {shown && (
        <div className="flex flex-col gap-4">
          {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
          <div className="flex items-start justify-between gap-4 rounded-tile bg-surface-alt p-4 text-sm">
            <span className="font-semibold text-ink">{copy.remaining}</span>
            <MoneyStack value={shown.remaining} strong />
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="flex flex-col items-start gap-2">
              <span aria-hidden="true" className="text-sm font-semibold text-ink">
                {copy.currency}
              </span>
              <Segmented
                label={copy.currency}
                value={currency}
                options={[
                  { value: 'usd', label: copy.usd },
                  { value: 'syp', label: copy.syp },
                ]}
                onChange={setCurrency}
              />
            </div>
            <SelectField
              label={copy.method}
              value={method}
              error={error.field('method')}
              options={METHODS.map((value) => ({ value, label: ar.paymentMethods[value] ?? value }))}
              onChange={(event) => {
                setMethod(METHODS.find((value) => value === event.target.value) ?? 'cash');
              }}
            />
          </div>
          <p className="flex items-center justify-between gap-4 text-sm">
            <span className="text-muted">{copy.amount}</span>
            <Money
              className="text-lg font-bold text-ink"
              value={shown.remaining[currency]}
              currency={currency}
            />
          </p>
          <TextField
            label={copy.note}
            value={note}
            maxLength={255}
            error={error.field('note')}
            onChange={(event) => {
              setNote(event.target.value);
            }}
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" disabled={pay.isPending} onClick={close}>
              {copy.keep}
            </Button>
            <Button loading={pay.isPending} disabled={error.refused} onClick={() => void save()}>
              {copy.confirm(number)}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
