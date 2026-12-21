import type { CategoryTree } from '../api/schemas';

export interface CategoriesRepo {
  /** The six fixed main categories with their subcategories. */
  tree(signal?: AbortSignal): Promise<CategoryTree>;
}
