import type { DateRange } from '@/core/dates';
import type { SeriesGroup } from '../api/schemas';

export const reportKeys = {
  all: ['reports'] as const,
  dashboard: (range: DateRange) => ['reports', 'dashboard', range.from, range.to] as const,
  salesSeries: (range: DateRange, group: SeriesGroup) =>
    ['reports', 'sales-series', group, range.from, range.to] as const,
};
