import { useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import { categoryKeys } from './keys';

/** Category tree for pickers and filters; changes rarely, so it stays fresh for 5 minutes. */
export function useCategoryTree() {
  return useQuery({
    queryKey: categoryKeys.tree,
    queryFn: ({ signal }) => repos.categories.tree(signal),
    staleTime: 5 * 60_000,
  });
}
