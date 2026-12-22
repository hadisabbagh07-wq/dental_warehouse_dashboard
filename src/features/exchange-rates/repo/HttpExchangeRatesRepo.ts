import type { ApiClient } from '@/core/api';
import { parseServerTimestamp } from '@/core/dates';
import { exchangeRateEndpoints } from '../api/endpoints';
import {
  currentRateSchema,
  type ExchangeRate,
  exchangeRatePageSchema,
  exchangeRateSchema,
  type SetRateRequest,
  setRateRequestSchema,
} from '../api/schemas';
import type { ExchangeRatesRepo, SetRateResult } from './ExchangeRatesRepo';

const MAX_HISTORY_PAGES = 3;
export const RATES_PER_PAGE = 15;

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

  async history(since: Date, signal?: AbortSignal): Promise<ExchangeRate[]> {
    const rates: ExchangeRate[] = [];
    for (let page = 1; page <= MAX_HISTORY_PAGES; page += 1) {
      const data = await this.#client.get(exchangeRateEndpoints.list, {
        schema: exchangeRatePageSchema,
        params: { page, per_page: 30 },
        ...(signal ? { signal } : {}),
      });
      for (const rate of data.items) {
        rates.push(rate);
        if (parseServerTimestamp(rate.created_at) < since) return rates;
      }
      if (data.pagination.current_page >= data.pagination.last_page) break;
    }
    return rates;
  }

  page(page: number, signal?: AbortSignal) {
    return this.#client.get(exchangeRateEndpoints.list, {
      schema: exchangeRatePageSchema,
      params: { page, per_page: RATES_PER_PAGE },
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
