import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { DateRange } from '@/core/dates';
import type { SeriesGroup } from '../api/schemas';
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
