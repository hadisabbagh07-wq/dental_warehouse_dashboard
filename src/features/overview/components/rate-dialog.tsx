import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { type Decimal, formatRate } from '@/core/money';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { useToast } from '@/core/ui/use-toast';
import { useSetRate } from '@/features/exchange-rates/hooks/use-exchange-rate';
import { overviewCopy } from '../copy';
import { type RateFormInput, type RateFormOutput, rateFormSchema } from './rate-form-schema';

interface RateDialogProps {
  open: boolean;
  current: Decimal;
  onClose: () => void;
}

/** "تعديل السعر": sends the rate exactly as typed; the server reprices (POST, never retried). */
export function RateDialog({ open, current, onClose }: RateDialogProps) {
  const setRate = useSetRate();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RateFormInput, unknown, RateFormOutput>({
    resolver: zodResolver(rateFormSchema),
    mode: 'onTouched',
    defaultValues: { usd_to_syp: '' },
  });

  const close = () => {
    form.reset();
    setFormError(null);
    setRate.reset();
    onClose();
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { message } = await setRate.mutateAsync(values);
      toast.success(message);
      close();
    } catch (error) {
      if (isApiError(error) && error.is(422)) {
        const fieldMessage = error.fieldErrors['usd_to_syp']?.[0];
        if (fieldMessage !== undefined) {
          form.setError('usd_to_syp', { type: 'server', message: fieldMessage }, { shouldFocus: true });
          return;
        }
      }
      setFormError(isApiError(error) ? error.message : ar.api.invalidResponse);
    }
  });

  return (
    <Dialog
      open={open}
      onClose={close}
      title={overviewCopy.rate.dialogTitle}
      description={overviewCopy.rate.dialogBody}
      closeLabel={ar.common.close}
    >
      <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void onSubmit(event)}>
        {formError !== null && <Alert tone="danger">{formError}</Alert>}
        <TextField
          label={overviewCopy.rate.field}
          hint={overviewCopy.rate.current(formatRate(current))}
          inputMode="decimal"
          dir="ltr"
          className="[&_input]:text-end"
          autoComplete="off"
          error={form.formState.errors.usd_to_syp?.message}
          {...form.register('usd_to_syp')}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={close} disabled={setRate.isPending}>
            {ar.common.cancel}
          </Button>
          <Button type="submit" loading={setRate.isPending}>
            {overviewCopy.rate.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
