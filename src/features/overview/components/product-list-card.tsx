import type { UseQueryResult } from '@tanstack/react-query';
import { PackageOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, CardHeader } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';

const tileTones = [
  'bg-success-tint text-success-text',
  'bg-warning-tint text-warning-text',
  'bg-violet-tint text-violet',
  'bg-sky-tint text-primary-strong',
] as const;

/** Rounded two-letter tile before a product name; tones cycle like Option B. */
export function InitialsTile({
  text,
  index,
  neutral = false,
}: {
  text: string;
  index: number;
  neutral?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-tile text-sm font-bold',
        neutral ? 'bg-surface-alt text-muted' : tileTones[index % tileTones.length],
      )}
    >
      {text}
    </span>
  );
}

/** One row: tile, name + detail on the start side, value on the end side. */
export function ProductRow({
  tile,
  name,
  detail,
  value,
}: {
  tile: ReactNode;
  name: string;
  detail: ReactNode;
  value: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3">
      {tile}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{name}</p>
        <p className="truncate text-sm text-muted tabular-nums">{detail}</p>
      </div>
      <p className="shrink-0 text-sm font-bold tabular-nums">{value}</p>
    </li>
  );
}

interface ProductListCardProps<T> {
  title: string;
  subtitle: string;
  query: UseQueryResult<T[]>;
  emptyTitle: string;
  emptyText: string;
  renderRow: (item: T, index: number) => ReactNode;
  className?: string | undefined;
  /** Extra classes for the list (e.g. two columns when the card spans the row on tablets). */
  listClassName?: string;
}

/** Card shell shared by the product lists of the overview: loading, error, empty, list. */
export function ProductListCard<T>({
  title,
  subtitle,
  query,
  emptyTitle,
  emptyText,
  renderRow,
  className,
  listClassName,
}: ProductListCardProps<T>) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title={title} description={subtitle} />
      {query.isError && !query.data ? (
        <ErrorState
          message={query.error.message}
          retrying={query.isFetching}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : !query.data ? (
        <LoadingRegion>
          <div className="flex flex-col gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </LoadingRegion>
      ) : query.data.length === 0 ? (
        <EmptyState icon={PackageOpen} title={emptyTitle} description={emptyText} />
      ) : (
        <ul className={cn('flex flex-col gap-4', listClassName)} aria-label={title}>
          {query.data.map(renderRow)}
        </ul>
      )}
    </Card>
  );
}
