import { History } from 'lucide-react';
import { useMemo } from 'react';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { plotValue } from '@/core/charts/plot';
import { formatMonthDay, parseServerTimestamp } from '@/core/dates';
import { formatRate } from '@/core/money';
import { Card, CardHeader } from '@/core/ui/card';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { ExchangeRate } from '../api/schemas';
import { ratesCopy } from '../copy';
import { useRateHistory } from '../hooks/use-exchange-rate';

const copy = ratesCopy.chart;
const DAYS = 90;

interface Point {
  t: number;
  /** Line height only (core/charts plotValue). */
  rate: number;
}

/**
 * Where the line starts (the rate in effect at `since`, or the first rate ever set when it is
 * newer) and the changes after it, oldest first.
 */
function windowOf(history: readonly ExchangeRate[], since: Date) {
  const inside = history.filter((r) => parseServerTimestamp(r.created_at) >= since);
  const before = history.find((r) => parseServerTimestamp(r.created_at) < since);
  if (before) return { start: before, startAt: since, changes: [...inside].reverse() };
  const first = inside.at(-1);
  return {
    start: first,
    startAt: first ? parseServerTimestamp(first.created_at) : since,
    changes: [...inside].reverse().slice(1),
  };
}

/** "تغيّر السعر": the last 90 days as a step line, oldest on the right (RTL). Decorative: the table is the data. */
export function RateChartCard() {
  const now = useMemo(() => new Date(), []);
  const since = useMemo(() => new Date(now.getTime() - DAYS * 86_400_000), [now]);
  const history = useRateHistory(since);
  const view = useMemo(() => (history.data ? windowOf(history.data, since) : null), [history.data, since]);
  const points = useMemo<Point[]>(() => {
    if (!view?.start) return [];
    const latest = view.changes.at(-1) ?? view.start;
    return [
      { t: view.startAt.getTime(), rate: plotValue(view.start.usd_to_syp) },
      ...view.changes.map((r) => ({
        t: parseServerTimestamp(r.created_at).getTime(),
        rate: plotValue(r.usd_to_syp),
      })),
      { t: now.getTime(), rate: plotValue(latest.usd_to_syp) },
    ];
  }, [view, now]);

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title={copy.title} action={<span className="text-sm text-muted">{copy.period}</span>} />
      {history.isError && !history.data ? (
        <ErrorState
          message={history.error.message}
          retrying={history.isFetching}
          onRetry={() => {
            void history.refetch();
          }}
        />
      ) : !view ? (
        <LoadingRegion>
          <Skeleton className="h-40 w-full" />
        </LoadingRegion>
      ) : !view.start ? (
        <EmptyState icon={History} title={copy.title} description={copy.empty} />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="h-40" aria-hidden="true" data-testid="rate-page-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                accessibilityLayer={false}
                data={points}
                margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
              >
                <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} reversed hide />
                <YAxis hide domain={['dataMin - 100', 'dataMax + 100']} />
                <Area
                  type="stepAfter"
                  dataKey="rate"
                  isAnimationActive={false}
                  stroke="var(--color-primary)"
                  strokeWidth={2}
                  fill="var(--color-sky-tint)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-between gap-4 text-sm text-muted tabular-nums">
            <span>{copy.from(formatMonthDay(view.startAt), formatRate(view.start.usd_to_syp))}</span>
            <span>{copy.today}</span>
          </div>
          {view.changes.length === 0 && <p className="text-sm text-muted">{copy.empty}</p>}
        </div>
      )}
    </Card>
  );
}
