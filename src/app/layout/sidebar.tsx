import { LogOut, Package } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { Pill } from '@/core/ui/pill';
import { avatarInitial } from '@/core/utils/initial';
import { useLogout, useMe } from '@/features/auth/hooks/use-session';
import { useDebtsSummary } from '@/features/debts/hooks/use-debts-summary';
import { type NavItem, navItems } from './nav-items';

/** Floating dark sidebar (Option B): brand, navigation, signed-in user + logout. */
export function Sidebar() {
  return (
    <aside className="sticky top-0 h-dvh shrink-0 p-shell print:hidden">
      <div className="flex h-full w-60 flex-col gap-6 overflow-y-auto rounded-sidebar bg-sidebar p-4 text-sidebar-ink">
        <div className="flex items-center gap-3 px-2 pt-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary">
            <Package className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-md font-bold">{ar.app.title}</p>
            <p className="text-sm text-sidebar-muted">{ar.app.subtitle}</p>
          </div>
        </div>

        <nav aria-label={ar.nav.label}>
          <ul className="flex flex-col gap-1">
            {navItems.map((item) => (
              <li key={item.path}>
                <SidebarLink item={item} />
              </li>
            ))}
          </ul>
        </nav>

        <UserCard />
      </div>
    </aside>
  );
}

function SidebarLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        cn(
          'flex h-11 items-center gap-3 rounded-full px-4 text-md font-medium transition-colors',
          isActive ? 'bg-primary-strong text-on-primary' : 'text-sidebar-ink hover:bg-sidebar-hover',
        )
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
      {/* Keeps a space between the label and the badge in the link's accessible name. */}{' '}
      {item.badge === 'overdue-debts' && <OverdueBadge />}
    </NavLink>
  );
}

/** Hidden while loading, on error and at zero: the badge only ever shows a real server count. */
function OverdueBadge() {
  const { data } = useDebtsSummary();
  const count = data?.overdue_invoices ?? 0;
  if (count <= 0) return null;
  const shown = count > 99 ? '99+' : String(count);
  return (
    <Pill tone="danger" className="ms-auto px-2 py-0">
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{ar.nav.overdueBadge(String(count))}</span>
    </Pill>
  );
}

function UserCard() {
  const { data: user } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  if (user === undefined) return null;

  return (
    <div className="mt-auto flex items-center gap-3 rounded-tile bg-sidebar-hover p-3">
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-md font-bold text-on-primary"
        aria-hidden="true"
      >
        {avatarInitial(user.name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-md font-semibold">{user.name}</p>
        <p className="truncate text-sm text-sidebar-muted">{user.role_label}</p>
      </div>
      <Button
        variant="onDark"
        size="icon"
        aria-label={logout.isPending ? ar.shell.loggingOut : ar.shell.logout}
        title={ar.shell.logout}
        loading={logout.isPending}
        onClick={() => {
          logout.mutate(undefined, {
            onSettled: () => {
              void navigate('/login', { replace: true });
            },
          });
        }}
      >
        {!logout.isPending && <LogOut className="size-5 rtl:-scale-x-100" aria-hidden="true" />}
      </Button>
    </div>
  );
}
