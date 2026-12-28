import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type {
  Product,
  ProductBulkMove,
  ProductFilters,
  ProductImagesArrange,
  ProductPatch,
  ProductRequest,
} from '../api/schemas';
import { productKeys } from './keys';

/** Products page; the previous page stays on screen while the next one loads. */
export function useProducts(filters: ProductFilters) {
  return useQuery({
    queryKey: productKeys.list(filters),
    queryFn: ({ signal }) => repos.products.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}

/** "بحاجة لإكمال" counts (v15, BF-44); idle while the feature is off. */
export function useNeedsCompletionCounts(filters: ProductFilters, enabled: boolean) {
  return useQuery({
    queryKey: productKeys.needsCounts(filters),
    queryFn: ({ signal }) => repos.products.needsCompletionCounts(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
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
          needs: '',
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
    mutationFn: ({ request, images }: { request: ProductRequest; images: readonly File[] }) =>
      repos.products.create(request, images),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateProduct(id: number) {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: (patch: ProductPatch) => repos.products.update(id, patch),
    onSuccess: () => invalidate(),
  });
}

/** "نقل إلى فئة" (v14): every product list, category counts and reports refetch. */
export function useBulkMoveProducts() {
  const invalidate = useInvalidateProducts();
  return useMutation({
    mutationFn: (body: ProductBulkMove) => repos.products.bulkMove(body),
    onSuccess: () => invalidate(),
  });
}

/**
 * Product photos (v14): add, reorder / set primary, remove. The answer is the whole product, so the
 * page shows it at once; lists refetch (thumbnails). Never retried.
 */
export function useProductImages(id: number) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateProducts();
  const onSuccess = async ({ data }: { data: Product }) => {
    queryClient.setQueryData(productKeys.detail(id), data);
    await invalidate(productKeys.detail(id));
  };
  return {
    add: useMutation({
      mutationFn: (files: readonly File[]) => repos.products.addImages(id, files),
      onSuccess,
    }),
    arrange: useMutation({
      mutationFn: (body: ProductImagesArrange) => repos.products.arrangeImages(id, body),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (imageId: number) => repos.products.removeImage(id, imageId),
      onSuccess,
    }),
  };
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
