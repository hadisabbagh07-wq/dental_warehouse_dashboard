import type { DateRange } from '@/core/dates';
import type { Dashboard, SalesSeries, SeriesGroup } from '../api/schemas';

export interface ReportsRepo {
  dashboard(range: DateRange, signal?: AbortSignal): Promise<Dashboard>;
  /** `group=week|month` is fake-only until BF-07. */
  salesSeries(range: DateRange, group: SeriesGroup, signal?: AbortSignal): Promise<SalesSeries>;
}
