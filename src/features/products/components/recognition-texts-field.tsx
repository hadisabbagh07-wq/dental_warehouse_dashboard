import { Plus, Trash2 } from 'lucide-react';
import { useId, useRef } from 'react';
import { useFieldArray, type UseFormReturn, useWatch } from 'react-hook-form';
import { Button } from '@/core/ui/button';
import { TextField } from '@/core/ui/field';
import { RECOGNITION_TEXTS_MAX } from '../api/schemas';
import { productsCopy } from '../copy';
import type { ProductFormInput, ProductFormOutput } from './product-form-schema';

const copy = productsCopy.form;

/**
 * "نصوص التعرّف بالصورة": what is printed on the box, one LTR line per text, up to 5. Used only to
 * recognise the product in a photo; the Arabic product name stays as it is.
 */
export function RecognitionTextsField({
  form,
}: {
  form: UseFormReturn<ProductFormInput, unknown, ProductFormOutput>;
}) {
  const hintId = useId();
  const addRef = useRef<HTMLButtonElement>(null);
  const rows = useFieldArray({ control: form.control, name: 'recognition_texts' });
  const values = useWatch({ control: form.control, name: 'recognition_texts' });
  const errors = form.formState.errors.recognition_texts;
  const full = rows.fields.length >= RECOGNITION_TEXTS_MAX;
  const only = rows.fields.length === 1;

  return (
    <fieldset className="col-span-2 flex flex-col gap-2" aria-describedby={hintId}>
      <legend className="mb-2 text-sm font-semibold text-ink">
        {copy.recognition.label} {copy.optional}
      </legend>
      <p id={hintId} className="text-sm text-muted">
        {copy.recognition.hint}
      </p>
      {rows.fields.map((field, index) => (
        <div key={field.id} className="flex items-start gap-2">
          <TextField
            label={<span className="sr-only">{copy.recognition.line(index + 1)}</span>}
            dir="ltr"
            className="grow gap-0 [&_input]:text-end"
            autoComplete="off"
            spellCheck={false}
            error={errors?.[index]?.value?.message}
            {...form.register(`recognition_texts.${index}.value`)}
          />
          {/* A single empty line has nothing to remove. */}
          {(!only || (values[index]?.value ?? '') !== '') && (
            <Button
              variant="ghost"
              size="icon"
              className="text-danger-text hover:bg-danger-tint"
              aria-label={copy.recognition.remove(index + 1)}
              onClick={() => {
                if (only) form.setValue('recognition_texts', [{ value: '' }], { shouldDirty: true });
                else rows.remove(index);
                addRef.current?.focus();
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      ))}
      {errors?.message !== undefined && (
        <p role="alert" className="text-sm font-medium text-danger-text">
          {errors.message}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button
          ref={addRef}
          variant="secondary"
          size="sm"
          aria-disabled={full || undefined}
          className={full ? 'cursor-not-allowed opacity-60' : undefined}
          onClick={() => {
            if (!full) rows.append({ value: '' });
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {copy.recognition.add}
        </Button>
        {full && <span className="text-sm text-muted">{copy.recognition.maxReached}</span>}
      </div>
    </fieldset>
  );
}
