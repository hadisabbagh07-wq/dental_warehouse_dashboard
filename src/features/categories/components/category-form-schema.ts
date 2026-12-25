import { z } from 'zod';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import { resolvePriceNames } from '@/core/pricing';
import type { CategoryCreateRequest, CategoryUpdateRequest, MainCategory, Subcategory } from '../api/schemas';
import { categoriesCopy } from '../copy';

const copy = categoriesCopy.form;

const label = (message: string) => z.string().trim().min(1, message).max(50);

/**
 * The category form. The sort order may stay empty only when creating (the server then uses 0).
 * A main category needs both price names (v14); a subcategory has none.
 */
export function categoryFormSchema(mode: 'create' | 'edit', kind: 'main' | 'sub' = 'sub') {
  return z.object({
    first_price_label: kind === 'main' ? label(copy.firstLabelRequired) : z.string(),
    second_price_label: kind === 'main' ? label(copy.secondLabelRequired) : z.string(),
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
  // A main category shows the names the dashboard uses today (server labels, key table as fallback).
  const names = parentId === null ? resolvePriceNames(category, category.key) : null;
  return {
    name: category.name,
    description: category.description ?? '',
    sort_order: String(category.sort_order),
    parent_id: parentId === null ? '' : String(parentId),
    is_active: category.is_active,
    first_price_label: names?.first ?? '',
    second_price_label: names?.second ?? '',
  };
}

export function emptySubcategoryForm(parentId: number): CategoryFormInput {
  return {
    name: '',
    description: '',
    sort_order: '',
    parent_id: String(parentId),
    is_active: true,
    first_price_label: '',
    second_price_label: '',
  };
}

export const emptyMainCategoryForm: CategoryFormInput = { ...emptySubcategoryForm(0), parent_id: '' };

const toInt = (text: string) => Number.parseInt(text, 10);

/** `POST /categories` body: a new subcategory, or (no parent) a new main category with its price names. */
export function formToCreate(values: CategoryFormOutput): CategoryCreateRequest {
  const common = {
    name: values.name,
    ...(values.description === '' ? {} : { description: values.description }),
    ...(values.sort_order === '' ? {} : { sort_order: toInt(values.sort_order) }),
  };
  if (values.parent_id === '') {
    return {
      ...common,
      first_price_label: values.first_price_label,
      second_price_label: values.second_price_label,
    };
  }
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
    ...(kind === 'main'
      ? { first_price_label: values.first_price_label, second_price_label: values.second_price_label }
      : {}),
  };
}
