import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { priceNames } from '@/core/pricing';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { useToast } from '@/core/ui/use-toast';
import type { MainCategory, Subcategory } from '../api/schemas';
import { categoriesCopy } from '../copy';
import { useCreateSubcategory, useUpdateCategory } from '../hooks/use-category-mutations';
import {
  type CategoryFormInput,
  type CategoryFormOutput,
  categoryFormSchema,
  categoryToForm,
  emptySubcategoryForm,
  formToCreate,
  formToUpdate,
} from './category-form-schema';

const copy = categoriesCopy.form;

/** What the dialog edits: a main category, a new subcategory, or an existing subcategory. */
export type CategoryTarget =
  | { kind: 'main'; category: MainCategory }
  | { kind: 'new-sub'; parent: MainCategory }
  | { kind: 'edit-sub'; category: Subcategory; parent: MainCategory };

const FIELDS = ['name', 'description', 'sort_order', 'parent_id', 'is_active'] as const;
type Field = (typeof FIELDS)[number];
const isField = (key: string): key is Field => (FIELDS as readonly string[]).includes(key);

function title(target: CategoryTarget) {
  if (target.kind === 'main') return copy.editMainTitle(target.category.name);
  if (target.kind === 'new-sub') return copy.newSubTitle(target.parent.name);
  return copy.editSubTitle(target.category.name);
}

function defaults(target: CategoryTarget): CategoryFormInput {
  if (target.kind === 'main') return categoryToForm(target.category, null);
  if (target.kind === 'new-sub') return emptySubcategoryForm(target.parent.id);
  return categoryToForm(target.category, target.parent.id);
}

interface CategoryFormProps {
  target: CategoryTarget;
  mains: readonly MainCategory[];
  onDone: () => void;
  onPendingChange: (pending: boolean) => void;
}

function CategoryForm({ target, mains, onDone, onPendingChange }: CategoryFormProps) {
  const create = useCreateSubcategory();
  const update = useUpdateCategory();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const mode = target.kind === 'new-sub' ? 'create' : 'edit';
  const form = useForm<CategoryFormInput, unknown, CategoryFormOutput>({
    resolver: zodResolver(categoryFormSchema(mode)),
    mode: 'onTouched',
    defaultValues: defaults(target),
  });
  const errors = form.formState.errors;
  const pending = create.isPending || update.isPending;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    onPendingChange(true);
    try {
      const { message } =
        target.kind === 'new-sub'
          ? await create.mutateAsync(formToCreate(values))
          : await update.mutateAsync({
              id: target.category.id,
              request: formToUpdate(values, target.kind === 'main' ? 'main' : 'sub'),
            });
      toast.success(message);
      onDone();
    } catch (error) {
      if (!isApiError(error)) {
        setFormError(ar.api.invalidResponse);
        return;
      }
      if (error.is(422)) {
        const unknown: string[] = [];
        let first = true;
        for (const [key, messages] of Object.entries(error.fieldErrors)) {
          const message = messages[0];
          if (message === undefined) continue;
          if (isField(key) && (key !== 'parent_id' || target.kind === 'edit-sub')) {
            form.setError(key, { type: 'server', message }, { shouldFocus: first });
            first = false;
          } else unknown.push(message);
        }
        setFormError(unknown.length > 0 ? unknown.join(' ') : null);
        return;
      }
      setFormError(error.message);
    } finally {
      onPendingChange(false);
    }
  });

  const names = target.kind === 'main' ? priceNames(target.category.key) : null;

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      {names && (
        <Alert tone="info">
          {copy.mainFixed} {categoriesCopy.page.priceNames}: {names.first} · {names.second}
        </Alert>
      )}
      <TextField
        label={copy.name}
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      {target.kind === 'edit-sub' && (
        <SelectField
          label={copy.parent}
          hint={copy.parentHint}
          error={errors.parent_id?.message}
          options={mains.map((main) => ({ value: String(main.id), label: main.name }))}
          {...form.register('parent_id')}
        />
      )}
      <TextField
        label={`${copy.description} ${copy.optional}`}
        autoComplete="off"
        error={errors.description?.message}
        {...form.register('description')}
      />
      <TextField
        label={mode === 'create' ? `${copy.sortOrder} ${copy.optional}` : copy.sortOrder}
        hint={copy.sortHint}
        inputMode="numeric"
        dir="ltr"
        className="[&_input]:text-end"
        autoComplete="off"
        error={errors.sort_order?.message}
        {...form.register('sort_order')}
      />
      {mode === 'edit' && <CheckboxField label={copy.active} {...form.register('is_active')} />}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onDone} disabled={pending}>
          {ar.common.cancel}
        </Button>
        <Button type="submit" loading={pending}>
          {mode === 'create' ? copy.create : copy.save}
        </Button>
      </div>
    </form>
  );
}

interface CategoryDialogProps {
  target: CategoryTarget | null;
  mains: readonly MainCategory[];
  onClose: () => void;
}

/** Edit a main category (name, description, sort, active) or create / edit a subcategory. */
export function CategoryDialog({ target, mains, onClose }: CategoryDialogProps) {
  const [pending, setPending] = useState(false);
  // The title stays while the dialog closes.
  const [shown, setShown] = useState(target);
  if (target !== null && target !== shown) setShown(target);

  return (
    <Dialog
      open={target !== null}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={shown ? title(shown) : ''}
      closeLabel={ar.common.close}
    >
      {target && (
        <CategoryForm
          key={`${target.kind}-${String(target.kind === 'new-sub' ? target.parent.id : target.category.id)}`}
          target={target}
          mains={mains}
          onDone={onClose}
          onPendingChange={setPending}
        />
      )}
    </Dialog>
  );
}
