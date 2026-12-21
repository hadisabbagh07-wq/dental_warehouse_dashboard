import type { ApiClient } from '@/core/api';
import { debtsEndpoints } from '../api/endpoints';
import { debtorsPageSchema, debtsResponseSchema } from '../api/schemas';
import type { DebtsRepo } from './DebtsRepo';

export class HttpDebtsRepo implements DebtsRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  async summary(signal?: AbortSignal) {
    // One debtor row is enough: the summary covers every debt.
    const data = await this.#client.get(debtsEndpoints.list, {
      schema: debtsResponseSchema,
      params: { per_page: 1 },
      ...(signal ? { signal } : {}),
    });
    return data.summary;
  }

  topDebtors(limit: number, signal?: AbortSignal) {
    return this.#client.get(debtsEndpoints.debtors, {
      schema: debtorsPageSchema,
      params: { per_page: limit },
      ...(signal ? { signal } : {}),
    });
  }
}
