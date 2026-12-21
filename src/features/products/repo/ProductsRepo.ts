import type { LowStockPage, ProductFilters, ProductPage } from '../api/schemas';

export interface ProductsRepo {
  /** First `limit` low-stock products; `pagination.total` is the full count (BF-17). */
  lowStock(limit: number, signal?: AbortSignal): Promise<LowStockPage>;
  list(filters: ProductFilters, signal?: AbortSignal): Promise<ProductPage>;
}
