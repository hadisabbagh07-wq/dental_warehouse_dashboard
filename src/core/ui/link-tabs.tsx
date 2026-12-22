import { NavLink } from 'react-router';
import { cn } from './cn';

export interface LinkTab {
  to: string;
  label: string;
  /** Active only on this exact path (not on its children). */
  end?: boolean;
}

/** Page sections as links (each has its own URL); the current one is marked with aria-current. */
export function LinkTabs({ label, tabs }: { label: string; tabs: readonly LinkTab[] }) {
  return (
    <nav aria-label={label}>
      <ul className="flex w-fit gap-2 rounded-full border border-border bg-surface p-1">
        {tabs.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              end={tab.end ?? false}
              className={({ isActive }) =>
                cn(
                  'inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold transition-colors',
                  isActive
                    ? 'bg-primary-strong text-on-primary'
                    : 'text-muted hover:bg-surface-alt hover:text-ink',
                )
              }
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
