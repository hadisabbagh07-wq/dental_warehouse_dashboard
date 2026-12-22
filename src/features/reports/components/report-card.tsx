import type { ReactNode } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Card } from '@/core/ui/card';
import { Skeleton } from '@/core/ui/skeleton';
import { ErrorState } from '@/core/ui/states';

interface QueryState {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  isFetching: boolean;
  refetch: () => unknown;
}

/**
 * Loading skeleton, or error with "إعادة المحاولة", for one or more queries of a report;
 * renders nothing once they all have data.
 */
export function ReportState({ queries, children }: { queries: readonly QueryState[]; children: ReactNode }) {
  const failed = queries.find((q) => q.isError);
  if (failed !== undefined) {
    return (
      <ErrorState
        message={isApiError(failed.error) ? failed.error.message : ar.api.invalidResponse}
        onRetry={() => {
          for (const q of queries) if (q.isError) void q.refetch();
        }}
        retrying={failed.isFetching}
      />
    );
  }
  if (queries.some((q) => q.isPending)) {
    return (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  return children;
}

/** A report: title, its filters (hidden in print), an optional note, then the table. */
export function ReportCard({
  title,
  period,
  filters,
  note,
  busy = false,
  children,
}: {
  title: string;
  /** "من … إلى …": shown under the title, on screen and on paper. */
  period?: string | undefined;
  filters?: ReactNode;
  note?: ReactNode;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4 print:border-0 print:p-0" aria-busy={busy || undefined}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          {period !== undefined && <p className="mt-1 text-sm text-muted">{period}</p>}
        </div>
        {filters !== undefined && (
          <div className="flex flex-wrap items-end gap-3 print:hidden">{filters}</div>
        )}
      </header>
      {note !== undefined && <p className="text-sm text-muted">{note}</p>}
      {children}
    </Card>
  );
}
