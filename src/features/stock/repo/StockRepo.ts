import type { WithMessage } from '@/core/api';
import type { Inventory, StockAdjustRequest, StockMovement, StockMovementPage } from '../api/schemas';

export interface StockRepo {
  inventory(signal?: AbortSignal): Promise<Inventory>;
  /** Newest first. */
  movements(productId: number, page: number, signal?: AbortSignal): Promise<StockMovementPage>;
  /** `POST /products/{id}/stock`. Never retried. */
  adjust(productId: number, request: StockAdjustRequest): Promise<WithMessage<StockMovement>>;
}
