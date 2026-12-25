import type { WithMessage } from '@/core/api';
import type { Category, CategoryTree, CategoryUpdateRequest, CategoryCreateRequest } from '../api/schemas';

export interface CategoriesRepo {
  /** The main categories with their subcategories. */
  tree(signal?: AbortSignal): Promise<CategoryTree>;
  /** `POST /categories`: a subcategory (`parent_id`) or a main category (v14, both price names). Never retried. */
  create(request: CategoryCreateRequest): Promise<WithMessage<Category>>;
  /** `PUT /categories/{id}`. Never retried. */
  update(id: number, request: CategoryUpdateRequest): Promise<WithMessage<Category>>;
  /** `DELETE /categories/{id}`: 422 `category_not_empty` while it has products or subcategories. Never retried. */
  remove(id: number): Promise<WithMessage<null>>;
}
