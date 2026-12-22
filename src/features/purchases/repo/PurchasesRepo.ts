import type { WithMessage } from '@/core/api';
import type { PurchaseDetails, PurchaseFilters, PurchasePage, PurchaseRequest } from '../api/schemas';

export interface PurchasesRepo {
  list(filters: PurchaseFilters, signal?: AbortSignal): Promise<PurchasePage>;
  get(id: number, signal?: AbortSignal): Promise<PurchaseDetails>;
  /** `POST /purchases`. Never retried. */
  create(request: PurchaseRequest): Promise<WithMessage<PurchaseDetails>>;
  /** `POST /purchases/{id}/cancel` (super admin). Never retried. */
  cancel(id: number): Promise<WithMessage<PurchaseDetails>>;
}
