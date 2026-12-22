import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import type {
  CategoryUpdateRequest,
  MainCategory,
  Subcategory,
  SubcategoryCreateRequest,
} from '../api/schemas';
import { categoriesCopy } from '../copy';

const copy = categoriesCopy.form;

/** The category form. The sort order may stay empty only when creating (the server then uses 0). */
export function categoryFormSchema(mode: 'create' | 'edit') {
  return z.object({
    name: z.string().trim().min(1, copy.nameRequired).max(255),
    description: z.string().trim(),
    sort_order: z
      .string()
      .transform(normaliseTypedNumber)
      .pipe(
        mode === 'edit'
          ? z
              .string()
              .min(1, copy.sortRequired)
              .regex(/^\d{1,6}$/, copy.invalidSort)
          : z.string().regex(/^\d{0,6}$/, copy.invalidSort),
      ),
    parent_id: z.string(),
    is_active: z.boolean(),
  });
}

export type CategoryFormInput = z.input<ReturnType<typeof categoryFormSchema>>;
export type CategoryFormOutput = z.output<ReturnType<typeof categoryFormSchema>>;

export function categoryToForm(
  category: MainCategory | Subcategory,
  parentId: number | null,
): CategoryFormInput {
  return {
    name: category.name,
    description: category.description ?? '',
    sort_order: String(category.sort_order),
    parent_id: parentId === null ? '' : String(parentId),
    is_active: category.is_active,
  };
}

export function emptySubcategoryForm(parentId: number): CategoryFormInput {
  return { name: '', description: '', sort_order: '', parent_id: String(parentId), is_active: true };
}

const toInt = (text: string) => Number.parseInt(text, 10);

/** `POST /categories` body for a new subcategory. */
export function formToCreate(values: CategoryFormOutput): SubcategoryCreateRequest {
  return {
    name: values.name,
    parent_id: toInt(values.parent_id),
    ...(values.description === '' ? {} : { description: values.description }),
    ...(values.sort_order === '' ? {} : { sort_order: toInt(values.sort_order) }),
  };
}

/** `PUT /categories/{id}` body. A main category never sends `parent_id`. */
export function formToUpdate(values: CategoryFormOutput, kind: 'main' | 'sub'): CategoryUpdateRequest {
  return {
    name: values.name,
    ...(kind === 'sub' ? { parent_id: toInt(values.parent_id) } : {}),
    description: values.description === '' ? null : values.description,
    sort_order: toInt(values.sort_order),
    is_active: values.is_active,
  };
}
