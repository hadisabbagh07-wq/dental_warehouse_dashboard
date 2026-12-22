import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { Segmented } from '@/core/ui/segmented';
import { useToast } from '@/core/ui/use-toast';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useSetInvoicePrices } from '../hooks/use-invoices';
import { ReasonField } from './reason-field';
import { useActionError } from '@/core/ui/use-action-error';

const copy = invoicesCopy.actions;
const PRICE = /^\d{1,9}(\.\d{1,4})?$/;

type Currency = 'usd' | 'syp';

/** "78000.00" → "78000", "2.50" → "2.5": the same decimal, written as a person would type it. */
const asTyped = (decimal: string) => (decimal.includes('.') ? decimal.replace(/\.?0+$/, '') : decimal);

/** The server's current selling prices in one currency, as typed text (never recomputed). */
const pricesIn = (invoice: Invoice, currency: Currency) =>
  Object.fromEntries(
    invoice.items.map((item) => [item.id, asTyped(String(item.adjusted_unit_price[currency]))]),
  );

/**
 * `PUT /invoices/{id}/prices`: only the lines whose price was changed are sent, exactly as typed;
 * the server converts, rounds SYP to 10 and recomputes the totals.
 */
export function PricesDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const mutation = useSetInvoicePrices(invoice.id);
  const toast = useToast();
  const error = useActionError();
  const [currency, setCurrency] = useState<Currency>('usd');
  const [values, setValues] = useState<Record<string, string>>(() => pricesIn(invoice, 'usd'));
  const [reason, setReason] = useState('');
  const [local, setLocal] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<readonly number[]>([]);

  const close = () => {
    if (!mutation.isPending) onClose();
  };

  const save = async () => {
    const initial = pricesIn(invoice, currency);
    const problems: Record<string, string> = {};
    const changed: { id: number; adjusted_unit_price: string }[] = [];
    for (const item of invoice.items) {
      const typed = normaliseTypedNumber(values[item.id] ?? '');
      if (typed === normaliseTypedNumber(initial[item.id] ?? '')) continue;
      if (!PRICE.test(typed) || !/[1-9]/.test(typed)) problems[String(item.id)] = copy.priceInvalid;
      else changed.push({ id: item.id, adjusted_unit_price: typed });
    }
    if (changed.length === 0 && Object.keys(problems).length === 0) problems['form'] = copy.pricesUnchanged;
    if (reason.trim() === '') problems['reason'] = copy.reasonRequired;
    setLocal(problems);
    if (Object.keys(problems).length > 0) return;
    error.reset();
    setSent(changed.map((line) => line.id));
    try {
      const { message } = await mutation.mutateAsync({ currency, items: changed, reason: reason.trim() });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, [
        'reason',
        ...changed.map((_, index) => `items.${String(index)}.adjusted_unit_price`),
      ]);
    }
  };

  /** A 422 on `items.N.adjusted_unit_price` belongs to the N-th line sent. */
  const serverError = (itemId: number) => {
    const sentIndex = sent.indexOf(itemId);
    return sentIndex < 0 ? undefined : error.field(`items.${String(sentIndex)}.adjusted_unit_price`);
  };

  return (
    <Dialog
      open
      onClose={close}
      title={copy.pricesTitle(invoice.invoice_number)}
      description={copy.pricesBody}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-start gap-2">
          <span aria-hidden="true" className="text-sm font-semibold text-ink">
            {copy.priceCurrency}
          </span>
          <Segmented
            label={copy.priceCurrency}
            value={currency}
            options={[
              { value: 'usd', label: invoicesCopy.currency.usd },
              { value: 'syp', label: invoicesCopy.currency.syp },
            ]}
            onChange={(next) => {
              setCurrency(next);
              setValues(pricesIn(invoice, next));
              setLocal({});
            }}
          />
        </div>
        <div className="flex flex-col gap-3">
          {invoice.items.map((item) => (
            <TextField
              key={item.id}
              label={copy.priceFor(item.product_name)}
              inputMode="decimal"
              dir="ltr"
              value={values[item.id] ?? ''}
              error={local[String(item.id)] ?? serverError(item.id)}
              onChange={(event) => {
                const text = event.target.value;
                setValues((current) => ({ ...current, [item.id]: text }));
              }}
            />
          ))}
        </div>
        <ReasonField value={reason} error={local['reason'] ?? error.field('reason')} onChange={setReason} />
        {local['form'] !== undefined && <Alert tone="danger">{local['form']}</Alert>}
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={mutation.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button loading={mutation.isPending} disabled={error.refused} onClick={() => void save()}>
            {copy.savePrices}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
