import { useMutation, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { CategoryUpdateRequest, SubcategoryCreateRequest } from '../api/schemas';

/**
 * Category writes (never retried). Afterwards the tree is refetched, and so are the product views
 * that show category names and the reports that group by category.
 */
function useInvalidateCategories() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => ['categories', 'products', 'reports'].includes(String(query.queryKey[0])),
    });
}

export function useCreateSubcategory() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (request: SubcategoryCreateRequest) => repos.categories.create(request),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateCategory() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: CategoryUpdateRequest }) =>
      repos.categories.update(id, request),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteCategory() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (id: number) => repos.categories.remove(id),
    onSuccess: () => invalidate(),
  });
}
