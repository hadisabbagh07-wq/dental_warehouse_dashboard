import type { ApiClient } from '@/core/api';
import type { DateRange } from '@/core/dates';
import { reportEndpoints } from '../api/endpoints';
import {
  categoriesReportSchema,
  customersReportSchema,
  dashboardSchema,
  priceEditsSchema,
  salesSeriesSchema,
  sellersSchema,
  type SeriesGroup,
  stagnantProductsSchema,
  topProductsSchema,
  type TopProductsSort,
} from '../api/schemas';
import type { ReportsRepo } from './ReportsRepo';

export class HttpReportsRepo implements ReportsRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  dashboard(range: DateRange, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.dashboard, {
      schema: dashboardSchema,
      params: { from: range.from, to: range.to },
      ...(signal ? { signal } : {}),
    });
  }

  salesSeries(range: DateRange, group: SeriesGroup, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.salesSeries, {
      schema: salesSeriesSchema,
      params: { from: range.from, to: range.to, group },
      ...(signal ? { signal } : {}),
    });
  }

  topProducts(range: DateRange, sort: TopProductsSort, limit: number, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.topProducts, {
      schema: topProductsSchema,
      params: { from: range.from, to: range.to, sort, limit },
      ...(signal ? { signal } : {}),
    });
  }

  sellers(range: DateRange, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.sellers, {
      schema: sellersSchema,
      params: { from: range.from, to: range.to },
      ...(signal ? { signal } : {}),
    });
  }

  priceEdits(range: DateRange, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.priceEdits, {
      schema: priceEditsSchema,
      params: { from: range.from, to: range.to },
      ...(signal ? { signal } : {}),
    });
  }

  customers(range: DateRange, limit: number, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.customers, {
      schema: customersReportSchema,
      params: { from: range.from, to: range.to, limit },
      ...(signal ? { signal } : {}),
    });
  }

  categories(range: DateRange, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.categories, {
      schema: categoriesReportSchema,
      params: { from: range.from, to: range.to },
      ...(signal ? { signal } : {}),
    });
  }

  stagnantProducts(days: number, limit: number, signal?: AbortSignal) {
    return this.#client.get(reportEndpoints.stagnantProducts, {
      schema: stagnantProductsSchema,
      params: { days, per_page: limit },
      ...(signal ? { signal } : {}),
    });
  }
}
