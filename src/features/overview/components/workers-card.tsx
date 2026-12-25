import { Users } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { ProportionBar } from '@/core/charts/proportion-bar';
import { thisMonth } from '@/core/dates';
import { formatPercent, formatSyp } from '@/core/money';
import { buttonVariants } from '@/core/ui/button-variants';
import { Card, CardHeader } from '@/core/ui/card';
import { Money } from '@/core/ui/money';
import { Pill } from '@/core/ui/pill';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { avatarInitial } from '@/core/utils/initial';
import { usePriceEdits, useSellers } from '@/features/reports/hooks/use-reports';
import { overviewCopy } from '../copy';

const copy = overviewCopy.workers;
/** More price edits than this in a month is highlighted for a look. */
const MANY_EDITS = 10;

/**
 * "أداء العمال هذا الشهر": `GET /reports/sellers` (sales and share) joined by `seller_id` with
 * `GET /reports/price-edits`, which lists only the workers who sold a line off the list price.
 */
export function WorkersCard() {
  const range = useMemo(() => thisMonth(new Date()), []);
  const query = useSellers(range);
  const edits = usePriceEdits(range);
  const rows = query.data;
  const editedLines = useMemo(
    () => new Map(edits.data?.map((e) => [e.seller_id, e.edited_lines])),
    [edits.data],
  );
  /** `undefined` while the price edits load or after they fail: shown as "—". */
  const editsOf = (sellerId: number) => (edits.data ? (editedLines.get(sellerId) ?? 0) : undefined);

  return (
    <Card>
      <CardHeader
        title={copy.title}
        action={
          <Link to="/reports" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            {copy.details}
          </Link>
        }
      />
      {query.isError && !rows ? (
        <ErrorState
          message={query.error.message}
          retrying={query.isFetching}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : !rows ? (
        <LoadingRegion>
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </LoadingRegion>
      ) : rows.length === 0 ? (
        <EmptyState icon={Users} title={copy.title} description={copy.empty} />
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{copy.title}</caption>
          <thead>
            <tr className="border-b border-border text-muted">
              <th scope="col" className="py-2 text-start font-medium">
                {copy.worker}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.invoices}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.sales}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.share}
              </th>
              <th scope="col" className="py-2 text-start font-medium">
                {copy.priceEdits}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.seller_id} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-3 text-start font-semibold text-ink">
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-tint text-primary-text"
                    >
                      {avatarInitial(row.seller_name)}
                    </span>
                    {row.seller_name}
                  </span>
                </th>
                <td className="py-3 text-ink tabular-nums">{row.invoices_count}</td>
                <td className="py-3">
                  <p className="font-bold text-ink">
                    <Money value={row.revenue.usd} currency="usd" />
                  </p>
                  <p className="text-muted tabular-nums">{formatSyp(row.revenue.syp)}</p>
                </td>
                <td className="py-3">
                  {row.sales_share_percent === null ? (
                    '—'
                  ) : (
                    <span className="flex items-center gap-3">
                      <ProportionBar
                        track
                        className="w-40"
                        segments={[
                          { key: 'share', percent: row.sales_share_percent, className: 'fill-primary' },
                        ]}
                      />
                      <span className="text-muted tabular-nums">
                        {formatPercent(row.sales_share_percent)}
                      </span>
                    </span>
                  )}
                </td>
                <td className="py-3">
                  <EditsPill count={editsOf(row.seller_id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function EditsPill({ count }: { count: number | undefined }) {
  if (count === undefined) return '—';
  return <Pill tone={count > MANY_EDITS ? 'warning' : 'neutral'}>{copy.edits(count)}</Pill>;
}
