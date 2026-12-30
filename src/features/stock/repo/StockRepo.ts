import type { WithMessage } from '@/core/api';
import type {
  Inventory,
  StockAdjustRequest,
  StockImportResult,
  StockMovement,
  StockMovementPage,
} from '../api/schemas';

export interface StockRepo {
  inventory(signal?: AbortSignal): Promise<Inventory>;
  /** Newest first. */
  movements(productId: number, page: number, signal?: AbortSignal): Promise<StockMovementPage>;
  /** `POST /products/{id}/stock`. Never retried. */
  adjust(productId: number, request: StockAdjustRequest): Promise<WithMessage<StockMovement>>;
  /**
   * `POST /products/import?type=stock` (multipart `file`). `save: false` only checks the file
   * (preview); `save: true` sends `dry_run=0` and saves everything or nothing. Never retried.
   */
  importStock(file: File, save: boolean): Promise<WithMessage<StockImportResult>>;
  /** `GET /products/export` (v16): .xlsx of every product, with its recognition texts. */
  exportProducts(): Promise<Blob>;
}
