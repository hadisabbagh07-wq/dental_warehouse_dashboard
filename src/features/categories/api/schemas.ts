import { z } from 'zod';
import { intSchema } from '@/core/api';

const categoryBaseSchema = z.object({
  id: intSchema,
  /** Main categories only (`human`, `labs`, …); `null` on subcategories (v12). */
  key: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  sort_order: intSchema,
  is_active: z.boolean(),
  products_count: intSchema,
  /**
   * The names of the two selling prices (v14). Set on main categories; a subcategory carries its
   * main category's names.
   */
  first_price_label: z.string(),
  second_price_label: z.string(),
});

/** `GET /categories?tree=1`: main categories with their subcategories (two levels only). */
export const categoryTreeSchema = z.array(
  categoryBaseSchema.extend({ subcategories: z.array(categoryBaseSchema) }),
);

/** `Category` returned by `POST` / `PUT /categories` (docs/api_contract.md §3). */
export const categorySchema = categoryBaseSchema.extend({
  type: z.string(),
  parent_id: intSchema.nullable(),
});

/** `POST /categories` for a subcategory: `parent_id` is always sent. */
export const subcategoryCreateSchema = z.object({
  name: z.string().min(1),
  parent_id: z.number().int().positive(),
  description: z.string().optional(),
  sort_order: z.number().int().nonnegative().optional(),
});

/** `POST /categories` for a main category (v14, super admin): no `parent_id`, both price names. */
export const mainCategoryCreateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  sort_order: z.number().int().nonnegative().optional(),
  first_price_label: z.string().min(1),
  second_price_label: z.string().min(1),
});

export const categoryCreateSchema = z.union([subcategoryCreateSchema, mainCategoryCreateSchema]);

/**
 * `PUT /categories/{id}`. A main category never sends `parent_id` (it never moves); a subcategory
 * always does (it may move to another main category).
 */
export const categoryUpdateSchema = z.object({
  name: z.string().min(1),
  parent_id: z.number().int().positive().optional(),
  description: z.string().nullable(),
  sort_order: z.number().int().nonnegative(),
  is_active: z.boolean(),
  /** Main categories only (v14). */
  first_price_label: z.string().min(1).optional(),
  second_price_label: z.string().min(1).optional(),
});

export type CategoryTree = z.infer<typeof categoryTreeSchema>;
export type MainCategory = CategoryTree[number];
export type Subcategory = MainCategory['subcategories'][number];
export type Category = z.infer<typeof categorySchema>;
export type SubcategoryCreateRequest = z.input<typeof subcategoryCreateSchema>;
export type CategoryCreateRequest = z.input<typeof categoryCreateSchema>;
export type CategoryUpdateRequest = z.input<typeof categoryUpdateSchema>;
