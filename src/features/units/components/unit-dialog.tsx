import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { useToast } from '@/core/ui/use-toast';
import type { Unit } from '../api/schemas';
import { unitsCopy } from '../copy';
import { useCreateUnit, useUpdateUnit } from '../hooks/use-units';

const copy = unitsCopy.form;

const unitFormSchema = z.object({
  name: z.string().trim().min(1, copy.nameRequired).max(50, copy.nameTooLong),
});
type UnitForm = z.infer<typeof unitFormSchema>;

/** What the dialog edits: a new unit, or the name of an existing one. */
export interface UnitTarget {
  unit: Unit | null;
}

function UnitFormBody({
  unit,
  onDone,
  onPendingChange,
}: {
  unit: Unit | null;
  onDone: () => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const create = useCreateUnit();
  const update = useUpdateUnit();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<UnitForm>({
    resolver: zodResolver(unitFormSchema),
    mode: 'onTouched',
    defaultValues: { name: unit?.name ?? '' },
  });
  const pending = create.isPending || update.isPending;

  const submit = form.handleSubmit(async ({ name }) => {
    setFormError(null);
    onPendingChange(true);
    try {
      const { message } = unit
        ? await update.mutateAsync({ id: unit.id, request: { name } })
        : await create.mutateAsync({ name });
      toast.success(message);
      onDone();
    } catch (error) {
      if (!isApiError(error)) setFormError(ar.api.invalidResponse);
      else {
        const nameError = error.fieldErrors['name']?.[0];
        if (error.is(422) && nameError !== undefined) {
          form.setError('name', { type: 'server', message: nameError }, { shouldFocus: true });
        } else setFormError(error.message);
      }
    } finally {
      onPendingChange(false);
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <TextField
        label={copy.name}
        hint={copy.nameHint}
        autoComplete="off"
        error={form.formState.errors.name?.message}
        {...form.register('name')}
      />
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone} disabled={pending}>
          {ar.common.cancel}
        </Button>
        <Button type="submit" loading={pending}>
          {unit ? copy.save : copy.create}
        </Button>
      </div>
    </form>
  );
}

/** "إضافة وحدة" / rename a unit. The server checks the name (unique) and answers 422 if not. */
export function UnitDialog({ target, onClose }: { target: UnitTarget | null; onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const [shown, setShown] = useState(target);
  if (target !== null && target !== shown) setShown(target);
  const title = shown?.unit ? copy.editTitle(shown.unit.name) : copy.newTitle;

  return (
    <Dialog
      open={target !== null}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={title}
      closeLabel={ar.common.close}
    >
      {target && (
        <UnitFormBody
          key={target.unit?.id ?? 'new'}
          unit={target.unit}
          onDone={onClose}
          onPendingChange={setPending}
        />
      )}
    </Dialog>
  );
}
