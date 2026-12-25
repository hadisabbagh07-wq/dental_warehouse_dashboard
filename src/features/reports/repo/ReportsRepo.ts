import type { DateRange } from '@/core/dates';
import type {
  CategoriesReport,
  CustomersReport,
  Dashboard,
  PriceEdits,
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
  /** Sales per worker, with each one's share of the period's sales. */
  sellers(range: DateRange, signal?: AbortSignal): Promise<Sellers>;
  /** Lines sold off the list price, per worker (only workers who edited a price). */
  priceEdits(range: DateRange, signal?: AbortSignal): Promise<PriceEdits>;
  /** Top customers by sales. */
  customers(range: DateRange, limit: number, signal?: AbortSignal): Promise<CustomersReport>;
  /** Sales per main category key; fake-only until BF-41. */
  categories(range: DateRange, signal?: AbortSignal): Promise<CategoriesReport>;
  /** Fake-only until BF-21. */
  stagnantProducts(days: number, limit: number, signal?: AbortSignal): Promise<StagnantProducts>;
}
