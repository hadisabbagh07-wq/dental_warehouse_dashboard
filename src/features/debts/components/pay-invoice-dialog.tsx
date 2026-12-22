import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { MoneyStack } from '@/core/ui/money-stack';
import { Segmented } from '@/core/ui/segmented';
import { SelectField } from '@/core/ui/select-field';
import { useActionError } from '@/core/ui/use-action-error';
import { useToast } from '@/core/ui/use-toast';
import { asTypedDecimal, normaliseTypedNumber } from '@/core/utils/typed-number';
import type { DebtInvoice } from '../api/schemas';
import { debtsCopy } from '../copy';
import { usePayInvoice } from '../hooks/use-debts';

const copy = debtsCopy.pay;
type Currency = 'usd' | 'syp';
type Method = 'cash' | 'card' | 'bank_transfer';
const METHODS: readonly Method[] = ['cash', 'card', 'bank_transfer'];
/** A positive decimal, sent exactly as typed (the server converts and checks the remaining). */
const AMOUNT = /^\d{1,12}(\.\d{1,4})?$/;
const isAmount = (text: string) => AMOUNT.test(text) && /[1-9]/.test(text);

/** The server's remaining in one currency, as a person would type it. */
const remainingIn = (invoice: DebtInvoice, currency: Currency) =>
  asTypedDecimal(String(invoice.remaining[currency]));

interface PayInvoiceDialogProps {
  invoice: DebtInvoice | null;
  onClose: () => void;
}

/**
 * "تسجيل دفعة" on one invoice (`POST /invoices/{id}/payments`): a debt is paid in one or more
 * payments, so any amount up to the remaining. The amount starts at the server's remaining and is
 * sent exactly as typed; "more than the remaining" is the server's call and its message is shown.
 * Never retried.
 */
export function PayInvoiceDialog({ invoice, onClose }: PayInvoiceDialogProps) {
  const pay = usePayInvoice();
  const toast = useToast();
  const error = useActionError();
  const [currency, setCurrency] = useState<Currency>('usd');
  const [method, setMethod] = useState<Method>('cash');
  const [amount, setAmount] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [note, setNote] = useState('');
  // The content stays while the dialog closes.
  const [shown, setShown] = useState(invoice);
  if (invoice !== null && invoice !== shown) {
    setShown(invoice);
    setCurrency('usd');
    setMethod('cash');
    setAmount(remainingIn(invoice, 'usd'));
    setInvalid(false);
    setNote('');
    error.reset();
  }

  const close = () => {
    if (pay.isPending) return;
    error.reset();
    onClose();
  };

  const fill = (to: Currency) => {
    if (!shown) return;
    setAmount(remainingIn(shown, to));
    setInvalid(false);
    error.reset();
  };

  const save = async () => {
    if (!shown) return;
    const typed = normaliseTypedNumber(amount);
    if (!isAmount(typed)) {
      setInvalid(true);
      return;
    }
    error.reset();
    try {
      const { message } = await pay.mutateAsync({
        invoiceId: shown.invoice_id,
        request: { amount: typed, currency, method, ...(note.trim() === '' ? {} : { note: note.trim() }) },
      });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['amount', 'currency', 'method', 'note']);
    }
  };

  const number = shown?.invoice_number ?? '';
  const currencyName = currency === 'usd' ? copy.usd : copy.syp;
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
                onChange={(next) => {
                  setCurrency(next);
                  fill(next);
                }}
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
          <div className="flex items-start gap-3">
            <TextField
              className="flex-1 [&_input]:text-end"
              label={copy.amount(currencyName)}
              hint={copy.amountHint}
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              value={amount}
              error={invalid ? copy.amountInvalid : error.field('amount')}
              onChange={(event) => {
                setAmount(event.target.value);
                setInvalid(false);
                error.reset();
              }}
            />
            <Button
              variant="secondary"
              className="mt-8"
              onClick={() => {
                fill(currency);
              }}
            >
              {copy.fill}
            </Button>
          </div>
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
