import type { DateRange } from '@/core/dates';
import type { SeriesGroup, TopProductsSort } from '../api/schemas';

export const reportKeys = {
  all: ['reports'] as const,
  dashboard: (range: DateRange) => ['reports', 'dashboard', range.from, range.to] as const,
  salesSeries: (range: DateRange, group: SeriesGroup) =>
    ['reports', 'sales-series', group, range.from, range.to] as const,
  topProducts: (range: DateRange, sort: TopProductsSort, limit: number) =>
    ['reports', 'top-products', sort, limit, range.from, range.to] as const,
  sellers: (range: DateRange) => ['reports', 'sellers', range.from, range.to] as const,
  priceEdits: (range: DateRange) => ['reports', 'price-edits', range.from, range.to] as const,
  customers: (range: DateRange, limit: number) =>
    ['reports', 'customers', limit, range.from, range.to] as const,
  categories: (range: DateRange) => ['reports', 'categories', range.from, range.to] as const,
  stagnantProducts: (days: number, limit: number) => ['reports', 'stagnant-products', days, limit] as const,
};
