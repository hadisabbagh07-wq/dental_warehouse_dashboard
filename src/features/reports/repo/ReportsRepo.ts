import type { DateRange } from '@/core/dates';
import type {
  Dashboard,
  Sellers,
  SalesSeries,
  SeriesGroup,
  StagnantProducts,
  TopProducts,
  TopProductsSort,
} from '../api/schemas';

export interface ReportsRepo {
  dashboard(range: DateRange, signal?: AbortSignal): Promise<Dashboard>;
  /** `group=week|month` is fake-only until BF-07. */
  salesSeries(range: DateRange, group: SeriesGroup, signal?: AbortSignal): Promise<SalesSeries>;
  topProducts(
    range: DateRange,
    sort: TopProductsSort,
    limit: number,
    signal?: AbortSignal,
  ): Promise<TopProducts>;
  /** Sales per worker (share BF-05 and price edits BF-06 are fake-only). */
  sellers(range: DateRange, signal?: AbortSignal): Promise<Sellers>;
  /** Fake-only until BF-21. */
  stagnantProducts(days: number, limit: number, signal?: AbortSignal): Promise<StagnantProducts>;
}
