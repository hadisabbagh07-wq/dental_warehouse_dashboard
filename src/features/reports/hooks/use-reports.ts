import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { DateRange } from '@/core/dates';
import type { SeriesGroup, TopProductsSort } from '../api/schemas';
import { reportKeys } from './keys';

/** `GET /reports/dashboard` for a range: `today` + `period` totals, all computed by the server. */
export function useDashboard(range: DateRange) {
  return useQuery({
    queryKey: reportKeys.dashboard(range),
    queryFn: ({ signal }) => repos.reports.dashboard(range, signal),
  });
}

/** Sales + profit per period. Keeps the previous series on screen while a toggle loads. */
export function useSalesSeries(range: DateRange, group: SeriesGroup) {
  return useQuery({
    queryKey: reportKeys.salesSeries(range, group),
    queryFn: ({ signal }) => repos.reports.salesSeries(range, group, signal),
    placeholderData: keepPreviousData,
  });
}

/** Best sellers (`sort=quantity`) or most profitable (`sort=profit`) products in a range. */
export function useTopProducts(range: DateRange, sort: TopProductsSort, limit: number) {
  return useQuery({
    queryKey: reportKeys.topProducts(range, sort, limit),
    queryFn: ({ signal }) => repos.reports.topProducts(range, sort, limit, signal),
  });
}

/** Workers' sales in a range (`GET /reports/sellers`). */
export function useSellers(range: DateRange) {
  return useQuery({
    queryKey: reportKeys.sellers(range),
    queryFn: ({ signal }) => repos.reports.sellers(range, signal),
  });
}

/** Price edits per worker in a range (`GET /reports/price-edits`). */
export function usePriceEdits(range: DateRange) {
  return useQuery({
    queryKey: reportKeys.priceEdits(range),
    queryFn: ({ signal }) => repos.reports.priceEdits(range, signal),
  });
}

/** `GET /reports/stagnant-products` (v14): products without a sale for `days` days. */
export function useStagnantProducts(days: number, limit: number) {
  return useQuery({
    queryKey: reportKeys.stagnantProducts(days, limit),
    queryFn: ({ signal }) => repos.reports.stagnantProducts(days, limit, signal),
    select: (page) => page.items,
  });
}

export function useCustomersReport(range: DateRange, limit: number) {
  return useQuery({
    queryKey: reportKeys.customers(range, limit),
    queryFn: ({ signal }) => repos.reports.customers(range, limit, signal),
    placeholderData: keepPreviousData,
  });
}

/** `GET /reports/categories` (v14, BF-41 done). */
export function useCategoriesReport(range: DateRange) {
  return useQuery({
    queryKey: reportKeys.categories(range),
    queryFn: ({ signal }) => repos.reports.categories(range, signal),
    placeholderData: keepPreviousData,
  });
}
