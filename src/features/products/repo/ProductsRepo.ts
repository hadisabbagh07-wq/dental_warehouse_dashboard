import type { WithMessage } from '@/core/api';
import type {
  LowStockPage,
  NeedsCompletionCounts,
  Product,
  ProductFilters,
  ProductPage,
  ProductBulkMove,
  ProductBulkMoveResult,
  ProductImagesArrange,
  ProductPatch,
  ProductRequest,
} from '../api/schemas';

export interface ProductsRepo {
  /** First `limit` low-stock products; `pagination.total` is the full count (BF-17). */
  lowStock(limit: number, signal?: AbortSignal): Promise<LowStockPage>;
  list(filters: ProductFilters, signal?: AbortSignal): Promise<ProductPage>;
  /** `GET /products/needs-completion/counts` over the other list filters (v15, BF-44). */
  needsCompletionCounts(filters: ProductFilters, signal?: AbortSignal): Promise<NeedsCompletionCounts>;
  get(id: number, signal?: AbortSignal): Promise<Product>;
  /** `GET /products/barcode/{code}`: a barcode or a product_code (404 `product_not_found`). */
  byCode(code: string, signal?: AbortSignal): Promise<Product>;
  /** `POST /products` (multipart, `images[]` up to 6, the first is primary). Never retried. */
  create(request: ProductRequest, images: readonly File[]): Promise<WithMessage<Product>>;
  /** `PATCH /products/{id}` with only the changed fields (v14). Never retried. */
  update(id: number, patch: ProductPatch): Promise<WithMessage<Product>>;
  remove(id: number): Promise<WithMessage<null>>;
  /** `PATCH /products/bulk`: all of them move or none (v14). Never retried. */
  bulkMove(body: ProductBulkMove): Promise<WithMessage<ProductBulkMoveResult>>;
  /** `POST /products/{id}` multipart `_method=PATCH` + `images[]`: added after the current ones (v14). */
  addImages(id: number, files: readonly File[]): Promise<WithMessage<Product>>;
  /** `PATCH /products/{id}/images` `{ order?, primary_id? }`. */
  arrangeImages(id: number, body: ProductImagesArrange): Promise<WithMessage<Product>>;
  /** `DELETE /products/{id}/images/{image}`: the next photo becomes primary. */
  removeImage(id: number, imageId: number): Promise<WithMessage<Product>>;
}
