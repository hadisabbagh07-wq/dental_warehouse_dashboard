import type { ProductCategory } from '../api/schemas';

/** "أسنان › حشوات" (main › sub), or the main category alone. */
export function categoryPath(category: ProductCategory): string {
  return category.parent ? `${category.parent.name} › ${category.name}` : category.name;
}
