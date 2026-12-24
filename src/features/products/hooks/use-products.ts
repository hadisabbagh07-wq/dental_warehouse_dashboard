import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { ProductFilters, ProductPatch, ProductRequest } from '../api/schemas';
import { productKeys } from './keys';

/** Products page; the previous page stays on screen while the next one loads. */
export function useProducts(filters: ProductFilters) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: ({ signal }) => repos.products.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}

/** Product picker (purchase form): first page of `GET /products?search=`; idle while empty. */
export function useProductSearch(text: string) {
  const search = text.trim();
  return useQuery({
    queryKey: productKeys.search(search),
    queryFn: ({ signal }) =>
      repos.products.list(
        {
          page: 1,
          search,
          categoryKey: '',
          subcategoryId: null,
          manufacturer: '',
          lowStock: false,
          active: 'all',
        },
        signal,
      ),
    enabled: search !== '',
    placeholderData: keepPreviousData,
  });
}

/** `GET /products/barcode/{code}` on demand (scan or type, then "إضافة"). */
export function useFindProductByCode() {
  const queryClient = useQueryClient();
  return (code: string) =>
    queryClient.query({
      queryKey: productKeys.byCode(code),
      queryFn: ({ signal }) => repos.products.byCode(code, signal),
      staleTime: 0,
    });
}

export function useProduct(id: number) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: ({ signal }) => repos.products.get(id, signal),
    enabled: Number.isSafeInteger(id) && id > 0,
  });
}

/**
 * Writes (never retried). Afterwards every product view is refetched, and so are the overview
 * reports and category counts that read products.
 */
function useInvalidateProducts() {
  const queryClient = useQueryClient();
  return (except?: readonly unknown[]) =>
    queryClient.invalidateQueries({
      predicate: (query) =>
        ['products', 'reports', 'categories'].includes(String(query.queryKey[0])) &&
        (except === undefined || JSON.stringify(query.queryKey) !== JSON.stringify(except)),
    });
}

export function useCreateProduct() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: ({ request, image }: { request: ProductRequest; image: File | null }) =>
      repos.products.create(request, image),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateProduct(id: number) {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: ({ patch, image }: { patch: ProductPatch; image: File | null }) =>
      repos.products.update(id, patch, image),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteProduct(id: number) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: () => repos.products.remove(id),
    // The deleted product's page is still on screen until the redirect: never refetch it (404).
    onSuccess: async () => {
      await invalidate(productKeys.detail(id));
      queryClient.removeQueries({ queryKey: productKeys.detail(id), type: 'inactive' });
    },
  });
}
