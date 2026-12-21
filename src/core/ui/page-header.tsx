import type { ReactNode } from 'react';
import { ar } from '@/core/i18n/ar';

interface PageHeaderProps {
  title: string;
  /** Under the title, e.g. today's date. */
  description?: ReactNode;
  /** Header search (invoice number, product, customer) when the page has one. */
  search?: ReactNode;
  /** Page actions, primary action last (it sits at the far end). */
  actions?: ReactNode;
}

/** Top of every page (Option B): title + date at the start, search and actions at the end. */
export function PageHeader({ title, description, search, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <title>{`${title} · ${ar.app.title}`}</title>
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold text-ink">{title}</h1>
        {description !== undefined && <p className="text-md text-muted">{description}</p>}
      </div>
      {(search !== undefined || actions !== undefined) && (
        <div className="flex items-center gap-3">
          {search}
          {actions}
        </div>
      )}
    </header>
  );
}
