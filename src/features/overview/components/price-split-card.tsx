import { useMemo } from 'react';
import { thisMonth } from '@/core/dates';
import { Card, CardHeader, Tile } from '@/core/ui/card';
import { MoneyStack } from '@/core/ui/money-stack';
import { SignedMoneyStack } from '@/core/ui/signed-money';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import type { ReportRow } from '@/features/reports/api/schemas';
import { useDashboard } from '@/features/reports/hooks/use-reports';
import { overviewCopy } from '../copy';

const copy = overviewCopy.priceSplit;

/**
 * "السعر الأساسي وسعر الفاتورة": v14 `list_revenue` next to `revenue`, and the difference as the
 * server sends it (`profit.from_price_adjustments`), for today and this month. Same
 * `GET /reports/dashboard` call as the KPI row (one cached query); nothing is computed here.
 */
export function PriceSplitCard() {
  const range = useMemo(() => thisMonth(new Date()), []);
  const query = useDashboard(range);
  const data = query.data;
  // Same query as the KPI row, which already shows its error and "إعادة المحاولة" (one error
  // per failure on the page); its retry refetches this card too.
  if (query.isError && !data) return null;

  return (
    <Card>
      <CardHeader title={copy.title} description={copy.description} />
      {!data ? (
        <LoadingRegion>
          <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
        </LoadingRegion>
      ) : (
        <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
          <Split title={copy.today} row={data.today} />
          <Split title={copy.month} row={data.period} />
        </div>
      )}
    </Card>
  );
}

function Split({ title, row }: { title: string; row: ReportRow }) {
  return (
    <Tile>
      <h3 className="mb-3 text-sm font-semibold text-muted">{title}</h3>
      <dl className="grid grid-cols-3 gap-4 text-sm">
        <div className="flex flex-col gap-2">
          <dt className="text-muted">{copy.listRevenue}</dt>
          <dd>
            <MoneyStack value={row.list_revenue} />
          </dd>
        </div>
        <div className="flex flex-col gap-2">
          <dt className="text-muted">{copy.revenue}</dt>
          <dd>
            <MoneyStack value={row.revenue} strong />
          </dd>
        </div>
        <div className="flex flex-col gap-2">
          <dt className="text-muted">{copy.difference}</dt>
          <dd>
            <SignedMoneyStack value={row.profit.from_price_adjustments} />
          </dd>
        </div>
      </dl>
    </Tile>
  );
}
