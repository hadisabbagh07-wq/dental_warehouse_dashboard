import type { ApiClient } from '@/core/api';
import type { DateRange } from '@/core/dates';
import { reportEndpoints } from '../api/endpoints';
import { dashboardSchema, salesSeriesSchema, type SeriesGroup } from '../api/schemas';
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
}
