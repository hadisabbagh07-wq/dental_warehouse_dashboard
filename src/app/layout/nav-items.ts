import {
  ChartColumn,
  DollarSign,
  FolderTree,
  House,
  type LucideIcon,
  Package,
  Settings,
  ReceiptText,
  Truck,
  UserRound,
  Users,
} from 'lucide-react';
import { ar } from '@/core/i18n/ar';
import { capabilities } from '../capabilities';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  /** Shows the overdue-invoices badge (`GET /debts` → `summary.overdue_invoices`). */
  badge?: 'overdue-debts';
  /** Shown only while this fake-only capability is on (hidden on the real API until it ships). */
  capability?: keyof typeof capabilities;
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
  // Saleh, 2026-12-27: Settings → الوحدات (units, proposed v15). Last, after المستخدمون.
  { path: '/settings', label: ar.nav.settings, icon: Settings, capability: 'units' },
];

/** The sidebar items to show now: a fake-only item is hidden while its capability is off. */
export const visibleNavItems = (): NavItem[] =>
  navItems.filter((item) => item.capability === undefined || capabilities[item.capability]);
