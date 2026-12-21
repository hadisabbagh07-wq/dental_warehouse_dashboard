import {
  ChartColumn,
  DollarSign,
  FolderTree,
  House,
  type LucideIcon,
  Package,
  ReceiptText,
  Truck,
  UserRound,
  Users,
} from 'lucide-react';
import { ar } from '@/core/i18n/ar';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Shows the overdue-invoices badge (`GET /debts` → `summary.overdue_invoices`). */
  badge?: 'overdue-debts';
}

/** Sidebar order (CLAUDE.md, design system). Every item has a route. */
export const navItems: readonly NavItem[] = [
  { path: '/', label: ar.nav.overview, icon: House },
  { path: '/products', label: ar.nav.products, icon: Package },
  { path: '/categories', label: ar.nav.categories, icon: FolderTree },
  { path: '/stock', label: ar.nav.stock, icon: Truck },
  { path: '/invoices', label: ar.nav.invoices, icon: ReceiptText },
  { path: '/customers', label: ar.nav.customers, icon: Users },
  { path: '/debts', label: ar.nav.debts, icon: DollarSign, badge: 'overdue-debts' },
  { path: '/reports', label: ar.nav.reports, icon: ChartColumn },
  { path: '/users', label: ar.nav.users, icon: UserRound },
];
