import { capabilities } from '@/app/capabilities';
import { History } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { plotValue } from '@/core/charts/plot';
import { formatMonthDay, lastNDays, parseServerTimestamp } from '@/core/dates';
import { formatRate, formatSyp, signOf } from '@/core/money';
import { Card, CardHeader } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Pill } from '@/core/ui/pill';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import type { ExchangeRate } from '@/features/exchange-rates/api/schemas';
import { useRateHistory } from '@/features/exchange-rates/hooks/use-exchange-rate';
import { useDashboard } from '@/features/reports/hooks/use-reports';
import { overviewCopy } from '../copy';

const copy = overviewCopy.rateHistory;
const DAYS = 30;
const LATEST = 3;

interface Point {
  t: number;
  /** Line height only (core/charts plotValue). */
  rate: number;
}

/** Window start, the rate in effect then, and the changes inside the window (oldest first). */
function windowOf(history: readonly ExchangeRate[], since: Date) {
  const inside = history.filter((r) => parseServerTimestamp(r.created_at) >= since);
  const before = history.find((r) => parseServerTimestamp(r.created_at) < since);
  return { start: before ?? inside.at(-1), changes: [...inside].reverse() };
}

/** "سعر الدولار" (Option B): the last 30 days as a step line, the change and the latest changes. */
export function RateHistoryCard({ className }: { className?: string | undefined }) {
  const now = useMemo(() => new Date(), []);
  const since = useMemo(() => new Date(now.getTime() - DAYS * 86_400_000), [now]);
  const history = useRateHistory(since);
  // Fake-only until BF-09: the server's change of the rate over the same 30 days.
  const dashboard = useDashboard(useMemo(() => lastNDays(DAYS, now), [now]));
  const change = capabilities.rateChange ? (dashboard.data?.exchange_rate?.change ?? null) : null;

  const view = useMemo(() => (history.data ? windowOf(history.data, since) : null), [history.data, since]);
  const points = useMemo<Point[]>(() => {
    if (!view?.start) return [];
    const latest = view.changes.at(-1) ?? view.start;
    return [
      { t: since.getTime(), rate: plotValue(view.start.usd_to_syp) },
      ...view.changes.map((r) => ({
        t: parseServerTimestamp(r.created_at).getTime(),
        rate: plotValue(r.usd_to_syp),
      })),
      { t: now.getTime(), rate: plotValue(latest.usd_to_syp) },
    ];
  }, [view, since, now]);

  const current = history.data?.[0];

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title={copy.title}
        action={
          <span className="flex items-center gap-3 text-sm">
            <span className="text-muted">{copy.period}</span>
            <Link to="/exchange-rates" className="font-semibold text-primary-strong hover:underline">
              {copy.all}
            </Link>
          </span>
        }
      />
      {history.isError && !history.data ? (
        <ErrorState
          message={history.error.message}
          retrying={history.isFetching}
          onRetry={() => {
            void history.refetch();
          }}
        />
      ) : !history.data || !view ? (
        <LoadingRegion>
          <div className="flex flex-col gap-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-36 w-full" />
          </div>
        </LoadingRegion>
      ) : !current || !view.start ? (
        <EmptyState icon={History} title={copy.title} description={copy.empty} />
      ) : (
        <div className="grid grid-cols-2 gap-6 desktop:grid-cols-1">
          <div className="flex flex-col gap-3">
            <p className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-bold text-ink tabular-nums">
                {formatSyp(current.usd_to_syp)}
              </span>
              {change !== null && signOf(change) !== 0 && (
                <Pill tone="success">
                  {copy.change(`${signOf(change) > 0 ? '+' : ''}${formatRate(change)}`)}
                </Pill>
              )}
            </p>
            <div className="h-36" aria-hidden="true" data-testid="rate-chart">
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
              <span>{copy.from(formatMonthDay(since), formatRate(view.start.usd_to_syp))}</span>
              <span>{copy.today}</span>
            </div>
          </div>
          <div className="flex flex-col">
            <h3 className="mb-1 text-sm font-semibold text-muted">{copy.latest}</h3>
            {view.changes.length === 0 ? (
              <p className="text-sm text-muted">{copy.empty}</p>
            ) : (
              <ul aria-label={copy.latest}>
                {[...view.changes]
                  .reverse()
                  .slice(0, LATEST)
                  .map((r) => (
                    <li
                      key={r.id}
                      className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">{formatMonthDay(r.created_at)}</p>
                        {r.set_by && <p className="text-sm text-muted">{copy.setBy(r.set_by.name)}</p>}
                      </div>
                      <p className="text-sm font-bold text-ink tabular-nums">{formatRate(r.usd_to_syp)}</p>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
