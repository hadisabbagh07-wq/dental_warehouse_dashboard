import type { ApiClient } from '@/core/api';
import { exchangeRateEndpoints } from '../api/endpoints';
import {
  currentRateSchema,
  exchangeRateSchema,
  type SetRateRequest,
  setRateRequestSchema,
} from '../api/schemas';
import type { ExchangeRatesRepo, SetRateResult } from './ExchangeRatesRepo';

export class HttpExchangeRatesRepo implements ExchangeRatesRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  current(signal?: AbortSignal) {
    return this.#client.get(exchangeRateEndpoints.current, {
      schema: currentRateSchema,
      ...(signal ? { signal } : {}),
    });
  }

  async set(request: SetRateRequest): Promise<SetRateResult> {
    const { data, message } = await this.#client.postWithMessage(exchangeRateEndpoints.create, {
      schema: exchangeRateSchema,
      body: setRateRequestSchema.parse(request),
    });
    return { rate: data, message };
  }
}
