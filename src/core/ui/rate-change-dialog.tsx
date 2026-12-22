import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { type Decimal, formatRate, rateChange, SYP_SUFFIX, toDecimal } from '@/core/money';
import { Alert } from './alert';
import { Button } from './button';
import { Dialog } from './dialog';
import { TextField } from './field';
import { type RateFormInput, type RateFormOutput, rateFormSchema } from './rate-form-schema';

const copy = ar.rate;

interface RateChangeDialogProps {
  open: boolean;
  current: Decimal;
  onClose: () => void;
  /** `POST /exchange-rates` with the rate exactly as typed; resolves to the server's message. */
  onSave: (usdToSyp: string) => Promise<string>;
  saving: boolean;
  /** Shows the server's message after a save. */
  onSaved: (message: string) => void;
}

/**
 * "تعديل سعر الدولار" in two steps: type the new rate, then confirm "old → new" and that the
 * server reprices every SYP price. The rate is sent exactly as typed; nothing is computed here.
 * Never retried. A 422 on the rate goes back to the field.
 */
export function RateChangeDialog({ open, current, onClose, onSave, saving, onSaved }: RateChangeDialogProps) {
  const [step, setStep] = useState<'edit' | 'confirm'>('edit');
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RateFormInput, unknown, RateFormOutput>({
    resolver: zodResolver(rateFormSchema),
    mode: 'onTouched',
    defaultValues: { usd_to_syp: '' },
  });
  const [typed, setTyped] = useState<string | null>(null);

  const close = () => {
    if (saving) return;
    form.reset();
    setStep('edit');
    setTyped(null);
    setFormError(null);
    onClose();
  };

  const review = form.handleSubmit((values) => {
    setFormError(null);
    setTyped(values.usd_to_syp);
    setStep('confirm');
  });

  const save = async () => {
    if (typed === null) return;
    setFormError(null);
    try {
      const message = await onSave(typed);
      onSaved(message);
      form.reset();
      setStep('edit');
      setTyped(null);
      onClose();
    } catch (error) {
      const fieldMessage =
        isApiError(error) && error.is(422) ? error.fieldErrors['usd_to_syp']?.[0] : undefined;
      if (fieldMessage !== undefined) {
        setStep('edit');
        form.setError('usd_to_syp', { type: 'server', message: fieldMessage }, { shouldFocus: true });
        return;
      }
      setFormError(isApiError(error) ? error.message : ar.api.invalidResponse);
    }
  };

  const from = formatRate(current);
  const to = typed === null ? '' : formatRate(toDecimal(typed));
  const guard = typed === null ? null : rateChange(current, toDecimal(typed));

  return (
    <Dialog
      open={open}
      onClose={close}
      title={copy.dialogTitle}
      description={step === 'edit' ? copy.editBody : copy.confirmBody}
      closeLabel={ar.common.close}
    >
      {step === 'edit' ? (
        <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void review(event)}>
          <TextField
            label={copy.field}
            hint={copy.current(from)}
            inputMode="decimal"
            dir="ltr"
            className="[&_input]:text-end"
            autoComplete="off"
            error={form.formState.errors.usd_to_syp?.message}
            {...form.register('usd_to_syp')}
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={close}>
              {ar.common.cancel}
            </Button>
            <Button type="submit">{copy.review}</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          {formError !== null && <Alert tone="danger">{formError}</Alert>}
          {guard?.large === true && (
            <Alert tone="warning">{copy.typo(guard.direction === 'up', guard.percent)}</Alert>
          )}
          <div
            className="flex items-center justify-between gap-4 rounded-tile bg-surface-alt p-4"
            role="group"
            aria-label={copy.change(from, to)}
          >
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted">{copy.from}</span>
              <span className="text-xl font-semibold text-muted tabular-nums">
                {from} {SYP_SUFFIX}
              </span>
            </div>
            <ArrowLeft className="size-5 text-muted" aria-hidden="true" />
            <div className="flex flex-col items-end gap-1">
              <span className="text-sm text-muted">{copy.to}</span>
              <span className="text-xl font-bold text-ink tabular-nums">
                {to} {SYP_SUFFIX}
              </span>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => {
                setFormError(null);
                setStep('edit');
              }}
            >
              {copy.back}
            </Button>
            <Button loading={saving} onClick={() => void save()}>
              {copy.save}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
