import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import { saveFile } from '@/core/utils/save-file';
import type { StockAdjustRequest } from '../api/schemas';
import { stockKeys } from './keys';

/** `GET /reports/inventory`: the stock page header. */
export function useInventory() {
  return useQuery({
    queryKey: stockKeys.inventory,
    queryFn: ({ signal }) => repos.stock.inventory(signal),
  });
}

export function useStockMovements(productId: number, page: number) {
  return useQuery({
    queryKey: stockKeys.movements(productId, page),
    queryFn: ({ signal }) => repos.stock.movements(productId, page, signal),
    placeholderData: keepPreviousData,
    enabled: Number.isSafeInteger(productId) && productId > 0,
  });
}

/** Adds stock (never retried); then the movements, products and reports are refetched. */
export function useAdjustStock(productId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: StockAdjustRequest) => repos.stock.adjust(productId, request),
    onSuccess: () =>
      queryClient.invalidateQueries({
        predicate: (query) => ['stock', 'products', 'reports'].includes(String(query.queryKey[0])),
      }),
  });
}

/** Stock import: preview, then save (never retried). A save refetches stock, products and reports. */
export function useStockImport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, save }: { file: File; save: boolean }) => repos.stock.importStock(file, save),
    onSuccess: (_result, { save }) =>
      save
        ? queryClient.invalidateQueries({
            predicate: (query) => ['stock', 'products', 'reports'].includes(String(query.queryKey[0])),
          })
        : undefined,
  });
}

/** The products Excel file (v16), saved by the browser. */
export function useExportProducts() {
  return useMutation({
    mutationFn: () => repos.stock.exportProducts(),
    onSuccess: (file) => {
      saveFile(file, 'products.xlsx');
    },
  });
}
