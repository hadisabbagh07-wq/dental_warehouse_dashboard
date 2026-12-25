import { ar } from '@/core/i18n/ar';
import type { LinkTab } from '@/core/ui/link-tabs';

/** The two sections of "المخزون والمشتريات" (stock and purchases features share them). */
export const stockSections: readonly LinkTab[] = [
  { to: '/stock', label: ar.stockSections.stock, end: true },
  { to: '/stock/purchases', label: ar.stockSections.purchases },
  { to: '/stock/import', label: ar.stockSections.import },
];
