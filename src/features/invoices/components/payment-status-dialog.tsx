import { useId, useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { Segmented } from '@/core/ui/segmented';
import { SelectField } from '@/core/ui/select-field';
import { useToast } from '@/core/ui/use-toast';
import type { Invoice } from '../api/schemas';
import { invoicesCopy } from '../copy';
import { useSetPaymentStatus } from '../hooks/use-invoices';
import { MoneyStack } from '@/core/ui/money-stack';
import { ReasonField } from './reason-field';
import { useActionError } from '@/core/ui/use-action-error';

const copy = invoicesCopy.actions;
type Choice = 'paid' | 'unpaid';
type Method = 'cash' | 'card' | 'bank_transfer';
const METHODS: readonly Method[] = ['cash', 'card', 'bank_transfer'];

interface PaymentStatusDialogProps {
  invoice: Invoice;
  open: boolean;
  onClose: () => void;
}

/**
 * "تغيير حالة الدفع": paid or unpaid only, never partial (handoff [3]). A walk-in invoice can't
 * become a debt ([11]). The amounts in the confirmation are the server's `due` / `paid`.
 */
export function PaymentStatusDialog({ invoice, open, onClose }: PaymentStatusDialogProps) {
  const mutation = useSetPaymentStatus(invoice.id);
  const toast = useToast();
  const error = useActionError();
  const groupName = useId();
  const hasActive = invoice.payments.some((payment) => !payment.is_voided);
  const canPay = invoice.payment.status !== 'paid';
  const canDebt = invoice.customer !== null && hasActive;
  const [choice, setChoice] = useState<Choice>(canPay ? 'paid' : 'unpaid');
  const [currency, setCurrency] = useState<'usd' | 'syp'>('usd');
  const [method, setMethod] = useState<Method>('cash');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');

  const close = () => {
    if (mutation.isPending) return;
    error.reset();
    setNote('');
    setReason('');
    onClose();
  };

  const save = async () => {
    error.reset();
    try {
      const { message } = await mutation.mutateAsync(
        choice === 'paid'
          ? { payment_status: 'paid', currency, method, ...(note.trim() === '' ? {} : { note: note.trim() }) }
          : { payment_status: 'unpaid', ...(reason.trim() === '' ? {} : { reason: reason.trim() }) },
      );
      toast.success(message);
      close();
    } catch (failure) {
      error.take(failure, ['currency', 'method', 'note', 'reason']);
    }
  };

  const options: { value: Choice; label: string; disabled: boolean; why: string | null }[] = [
    { value: 'paid', label: copy.markPaid, disabled: !canPay, why: canPay ? null : copy.alreadyPaid },
    {
      value: 'unpaid',
      label: copy.markUnpaid,
      disabled: !canDebt,
      why: invoice.customer === null ? copy.walkInNoDebt : hasActive ? null : copy.alreadyUnpaid,
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={close}
      title={copy.paymentTitle(invoice.invoice_number)}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-ink">{copy.paymentStatus}</legend>
          {options.map((option) => (
            <label
              key={option.value}
              className="flex items-start gap-3 rounded-tile border border-border p-3 has-checked:border-primary has-disabled:opacity-60"
            >
              <input
                type="radio"
                name={groupName}
                value={option.value}
                checked={choice === option.value && !option.disabled}
                disabled={option.disabled}
                aria-describedby={option.why === null ? undefined : `${groupName}-${option.value}`}
                className="mt-1 accent-primary-strong"
                onChange={() => {
                  setChoice(option.value);
                  error.reset();
                }}
              />
              <span className="flex flex-col gap-1">
                <span className="font-semibold text-ink">{option.label}</span>
                {option.why !== null && (
                  <span id={`${groupName}-${option.value}`} className="text-sm text-muted">
                    {option.why}
                  </span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
        {choice === 'paid' && canPay && (
          <>
            <div className="flex items-start justify-between gap-4 rounded-tile bg-surface-alt p-4 text-sm">
              <span className="font-semibold text-ink">{copy.paidEffect}</span>
              <MoneyStack value={invoice.payment.due} strong />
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
                    { value: 'usd', label: invoicesCopy.currency.usd },
                    { value: 'syp', label: invoicesCopy.currency.syp },
                  ]}
                  onChange={setCurrency}
                />
              </div>
              <SelectField
                label={copy.method}
                value={method}
                error={error.field('method')}
                options={METHODS.map((value) => ({ value, label: invoicesCopy.methods[value] ?? value }))}
                onChange={(event) => {
                  setMethod(METHODS.find((value) => value === event.target.value) ?? 'cash');
                }}
              />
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
          </>
        )}
        {choice === 'unpaid' && canDebt && (
          <>
            <div className="flex items-start justify-between gap-4 rounded-tile bg-surface-alt p-4 text-sm">
              <span className="font-semibold text-ink">{copy.unpaidEffect}</span>
              <MoneyStack value={invoice.payment.paid} strong />
            </div>
            <ReasonField
              label={copy.unpaidReason}
              required={false}
              value={reason}
              error={error.field('reason')}
              onChange={setReason}
            />
          </>
        )}
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={mutation.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={error.refused || (choice === 'paid' ? !canPay : !canDebt)}
            onClick={() => void save()}
          >
            {choice === 'paid'
              ? copy.savePaid(invoice.invoice_number)
              : copy.saveUnpaid(invoice.invoice_number)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
