import { useCallback } from 'react';
import { mainCategoryKey, type PriceNames, resolvePriceNames } from '@/core/pricing';
import { useCategoryTree } from './use-category-tree';

/** A product's category as v14 sends it: a main category, or a subcategory with its `parent`. */
export interface CategoryRef {
  id: number;
  key?: string | null;
  parent?: { id: number; key?: string | null } | null;
}

/**
 * Names the two selling prices of a product's category: the main category's labels from the tree
 * (v14, the server's names win), else the key table in core/pricing while the tree loads or fails.
 */
export function usePriceNames(): (category: CategoryRef | null | undefined) => PriceNames {
  const tree = useCategoryTree();
  return useCallback(
    (category) => {
      if (!category) return resolvePriceNames(null, null);
      const mainId = category.parent?.id ?? category.id;
      const main = tree.data?.find((row) => row.id === mainId);
      return resolvePriceNames(main, mainCategoryKey(category));
    },
    [tree.data],
  );
}
