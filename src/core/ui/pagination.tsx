import { ar } from '@/core/i18n/ar';
import { Button } from './button';

interface PaginationProps {
  page: number;
  lastPage: number;
  total: number;
  onChange: (page: number) => void;
  /** e.g. "المنتجات": names the navigation landmark. */
  label: string;
}

/** Server pagination: previous / next and "صفحة 1 من 2 · 18 نتيجة". In RTL "السابقة" sits on the right. */
export function Pagination({ page, lastPage, total, onChange, label }: PaginationProps) {
  return (
    <nav aria-label={ar.pagination.label(label)} className="flex items-center justify-between gap-4">
      <p className="text-sm text-muted tabular-nums" aria-live="polite">
        {ar.pagination.status(page, lastPage, total)}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => {
            onChange(page - 1);
          }}
        >
          {ar.pagination.previous}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= lastPage}
          onClick={() => {
            onChange(page + 1);
          }}
        >
          {ar.pagination.next}
        </Button>
      </div>
    </nav>
  );
}
