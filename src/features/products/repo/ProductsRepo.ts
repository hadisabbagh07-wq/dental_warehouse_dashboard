import type { WithMessage } from '@/core/api';
import type { LowStockPage, Product, ProductFilters, ProductPage, ProductRequest } from '../api/schemas';

export interface ProductsRepo {
  /** First `limit` low-stock products; `pagination.total` is the full count (BF-17). */
  lowStock(limit: number, signal?: AbortSignal): Promise<LowStockPage>;
  list(filters: ProductFilters, signal?: AbortSignal): Promise<ProductPage>;
  get(id: number, signal?: AbortSignal): Promise<Product>;
  /** `POST /products` (multipart, optional image). Never retried. */
  create(request: ProductRequest, image: File | null): Promise<WithMessage<Product>>;
  /** `PUT /products/{id}`; with a new image `POST /products/{id}` + `_method=PUT` (fake-only, BF-14). */
  update(id: number, request: ProductRequest, image: File | null): Promise<WithMessage<Product>>;
  remove(id: number): Promise<WithMessage<null>>;
}
