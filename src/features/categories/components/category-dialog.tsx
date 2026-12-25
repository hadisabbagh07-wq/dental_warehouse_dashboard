import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { useToast } from '@/core/ui/use-toast';
import type { MainCategory, Subcategory } from '../api/schemas';
import { categoriesCopy } from '../copy';
import { useCreateCategory, useUpdateCategory } from '../hooks/use-category-mutations';
import {
  type CategoryFormInput,
  type CategoryFormOutput,
  categoryFormSchema,
  categoryToForm,
  emptyMainCategoryForm,
  emptySubcategoryForm,
  formToCreate,
  formToUpdate,
} from './category-form-schema';

const copy = categoriesCopy.form;

/** What the dialog edits: a main category (new or existing), or a subcategory (new or existing). */
export type CategoryTarget =
  | { kind: 'new-main' }
  | { kind: 'main'; category: MainCategory }
  | { kind: 'new-sub'; parent: MainCategory }
  | { kind: 'edit-sub'; category: Subcategory; parent: MainCategory };

const FIELDS = [
  'name',
  'description',
  'sort_order',
  'parent_id',
  'is_active',
  'first_price_label',
  'second_price_label',
] as const;
type Field = (typeof FIELDS)[number];
const isField = (key: string): key is Field => (FIELDS as readonly string[]).includes(key);

function title(target: CategoryTarget) {
  if (target.kind === 'new-main') return copy.newMainTitle;
  if (target.kind === 'main') return copy.editMainTitle(target.category.name);
  if (target.kind === 'new-sub') return copy.newSubTitle(target.parent.name);
  return copy.editSubTitle(target.category.name);
}

function defaults(target: CategoryTarget): CategoryFormInput {
  if (target.kind === 'new-main') return emptyMainCategoryForm;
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
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const mode = target.kind === 'new-sub' || target.kind === 'new-main' ? 'create' : 'edit';
  const isMain = target.kind === 'main' || target.kind === 'new-main';
  const form = useForm<CategoryFormInput, unknown, CategoryFormOutput>({
    resolver: zodResolver(categoryFormSchema(mode, isMain ? 'main' : 'sub')),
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
        target.kind === 'new-sub' || target.kind === 'new-main'
          ? await create.mutateAsync(formToCreate(values))
          : await update.mutateAsync({
              id: target.category.id,
              request: formToUpdate(values, isMain ? 'main' : 'sub'),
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

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <TextField
        label={copy.name}
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      {isMain && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm text-muted">
            {target.kind === 'new-main' ? copy.labelsHint : copy.labelsChangeHint}
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label={copy.firstLabel}
              autoComplete="off"
              error={errors.first_price_label?.message}
              {...form.register('first_price_label')}
            />
            <TextField
              label={copy.secondLabel}
              autoComplete="off"
              error={errors.second_price_label?.message}
              {...form.register('second_price_label')}
            />
          </div>
        </fieldset>
      )}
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
          {target.kind === 'new-main' ? copy.createMain : mode === 'create' ? copy.create : copy.save}
        </Button>
      </div>
    </form>
  );
}

function targetKey(target: CategoryTarget) {
  if (target.kind === 'new-main') return 'new-main';
  return `${target.kind}-${String(target.kind === 'new-sub' ? target.parent.id : target.category.id)}`;
}

interface CategoryDialogProps {
  target: CategoryTarget | null;
  mains: readonly MainCategory[];
  onClose: () => void;
}

/** Create / edit a main category (with its two price names) or a subcategory. */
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
          key={targetKey(target)}
          target={target}
          mains={mains}
          onDone={onClose}
          onPendingChange={setPending}
        />
      )}
    </Dialog>
  );
}
