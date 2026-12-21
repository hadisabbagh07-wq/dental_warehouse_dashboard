import { z } from 'zod';
import { intSchema } from '@/core/api';

const categoryBaseSchema = z.object({
  id: intSchema,
  /** Main categories only (`human`, `labs`, …); `null` on subcategories (v12). */
  key: z.string().nullable(),
  name: z.string(),
  sort_order: intSchema,
  is_active: z.boolean(),
  products_count: intSchema,
});

/** `GET /categories?tree=1`: main categories with their subcategories (two levels only). */
export const categoryTreeSchema = z.array(
  categoryBaseSchema.extend({ subcategories: z.array(categoryBaseSchema) }),
);

export type CategoryTree = z.infer<typeof categoryTreeSchema>;
export type MainCategory = CategoryTree[number];
export type Subcategory = MainCategory['subcategories'][number];
