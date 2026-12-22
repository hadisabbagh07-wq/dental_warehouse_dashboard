import type { ApiClient } from '@/core/api';
import { purchaseEndpoints } from '../api/endpoints';
import {
  purchaseDetailsSchema,
  type PurchaseFilters,
  purchasePageSchema,
  type PurchaseRequest,
  purchaseRequestSchema,
} from '../api/schemas';
import type { PurchasesRepo } from './PurchasesRepo';

export const PURCHASES_PER_PAGE = 15;

/** Query params of `GET /purchases`; empty filters are left out. */
export function purchaseListParams(filters: PurchaseFilters) {
  return {
    page: filters.page,
    per_page: PURCHASES_PER_PAGE,
    ...(filters.supplier === '' ? {} : { supplier: filters.supplier }),
    ...(filters.from === '' ? {} : { date_from: filters.from }),
    ...(filters.to === '' ? {} : { date_to: filters.to }),
    ...(filters.status === 'all' ? {} : { status: filters.status }),
  };
}

export class HttpPurchasesRepo implements PurchasesRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  list(filters: PurchaseFilters, signal?: AbortSignal) {
    return this.#client.get(purchaseEndpoints.list, {
      schema: purchasePageSchema,
      params: purchaseListParams(filters),
      ...(signal ? { signal } : {}),
    });
  }

  get(id: number, signal?: AbortSignal) {
    return this.#client.get(purchaseEndpoints.one(id), {
      schema: purchaseDetailsSchema,
      ...(signal ? { signal } : {}),
    });
  }

  create(request: PurchaseRequest) {
    return this.#client.postWithMessage(purchaseEndpoints.create, {
      schema: purchaseDetailsSchema,
      body: purchaseRequestSchema.parse(request),
    });
  }

  cancel(id: number) {
    return this.#client.postWithMessage(purchaseEndpoints.cancel(id), { schema: purchaseDetailsSchema });
  }
}
