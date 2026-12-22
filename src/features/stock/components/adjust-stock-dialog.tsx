import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { useToast } from '@/core/ui/use-toast';
import { stockCopy } from '../copy';
import { useAdjustStock } from '../hooks/use-stock';
import {
  type AdjustFormInput,
  type AdjustFormOutput,
  adjustFormSchema,
  adjustToRequest,
} from './adjust-form-schema';

const copy = stockCopy.adjust;

export interface AdjustTarget {
  id: number;
  name: string;
}

interface AdjustFormProps {
  product: AdjustTarget;
  onDone: () => void;
  onPendingChange: (pending: boolean) => void;
}

function AdjustForm({ product, onDone, onPendingChange }: AdjustFormProps) {
  const adjust = useAdjustStock(product.id);
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<AdjustFormInput, unknown, AdjustFormOutput>({
    resolver: zodResolver(adjustFormSchema),
    mode: 'onTouched',
    defaultValues: { quantity: '', reason: '' },
  });
  const errors = form.formState.errors;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    onPendingChange(true);
    try {
      const { message } = await adjust.mutateAsync(adjustToRequest(values));
      toast.success(message);
      onDone();
    } catch (error) {
      if (!isApiError(error)) {
        setFormError(ar.api.invalidResponse);
        return;
      }
      if (error.is(422)) {
        const unknown: string[] = [];
        for (const [key, messages] of Object.entries(error.fieldErrors)) {
          const message = messages[0];
          if (message === undefined) continue;
          if (key === 'quantity')
            form.setError('quantity', { type: 'server', message }, { shouldFocus: true });
          else if (key === 'note') form.setError('reason', { type: 'server', message });
          else unknown.push(message);
        }
        setFormError(unknown.length > 0 ? unknown.join(' ') : null);
        return;
      }
      setFormError(error.message);
    } finally {
      onPendingChange(false);
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <TextField
        label={copy.quantity}
        inputMode="numeric"
        dir="ltr"
        className="[&_input]:text-end"
        autoComplete="off"
        error={errors.quantity?.message}
        {...form.register('quantity')}
      />
      <TextField
        label={copy.reason}
        hint={copy.reasonHint}
        autoComplete="off"
        error={errors.reason?.message}
        {...form.register('reason')}
      />
      <p className="text-sm text-muted">{copy.decreaseLater}</p>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone} disabled={adjust.isPending}>
          {ar.common.cancel}
        </Button>
        <Button type="submit" loading={adjust.isPending}>
          {copy.save}
        </Button>
      </div>
    </form>
  );
}

interface AdjustStockDialogProps {
  product: AdjustTarget | null;
  onClose: () => void;
}

/** "إضافة كمية": `POST /products/{id}/stock` with a required reason (never retried). */
export function AdjustStockDialog({ product, onClose }: AdjustStockDialogProps) {
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState(product);
  if (product !== null && product !== shown) setShown(product);
  return (
    <Dialog
      open={product !== null}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={copy.title(shown?.name ?? '')}
      description={copy.body}
      closeLabel={ar.common.close}
    >
      {product && (
        <AdjustForm key={product.id} product={product} onDone={onClose} onPendingChange={setPending} />
      )}
    </Dialog>
  );
}
