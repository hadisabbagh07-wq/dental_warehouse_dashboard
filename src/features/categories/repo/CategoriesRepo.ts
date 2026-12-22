import type { WithMessage } from '@/core/api';
import type { Category, CategoryTree, CategoryUpdateRequest, SubcategoryCreateRequest } from '../api/schemas';

export interface CategoriesRepo {
  /** The six fixed main categories with their subcategories. */
  tree(signal?: AbortSignal): Promise<CategoryTree>;
  /** `POST /categories` (subcategories only). Never retried. */
  create(request: SubcategoryCreateRequest): Promise<WithMessage<Category>>;
  /** `PUT /categories/{id}`. Never retried. */
  update(id: number, request: CategoryUpdateRequest): Promise<WithMessage<Category>>;
  /** `DELETE /categories/{id}` (subcategories only; 422 while it has products). Never retried. */
  remove(id: number): Promise<WithMessage<null>>;
}
