import { capabilities } from '@/app/capabilities';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts';
import { TokenBar } from '@/core/charts/bar-shape';
import { chartAnimationsOn, plotValue } from '@/core/charts/plot';
import { formatMonthDay, formatMonthName, type PeriodGroup, recentPeriods } from '@/core/dates';
import { Card, CardHeader } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';
import { Segmented } from '@/core/ui/segmented';
import { LoadingRegion, Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { ChartColumn } from 'lucide-react';
import type { ReportRow } from '@/features/reports/api/schemas';
import { useSalesSeries } from '@/features/reports/hooks/use-reports';
import { overviewCopy } from '../copy';

const copy = overviewCopy.chart;
type Currency = 'usd' | 'syp';

const PERIOD_COUNT: Record<PeriodGroup, number> = { day: 14, week: 12, month: 12 };

interface Datum {
  key: string;
  label: string;
  /** Bar heights only (core/charts plotValue); null = no sales in that period. */
  sales: number | null;
  profit: number | null;
  row: ReportRow | undefined;
  current: boolean;
}

function periodLabel(start: string, group: PeriodGroup): string {
  if (group === 'day') return formatMonthDay(start);
  if (group === 'week') return copy.weekOf(formatMonthDay(start));
  return formatMonthName(start);
}

/** A server amount of the row in the chosen currency; `<Money>` keeps "$" in place in Arabic text. */
function Amount({ row, currency, field }: { row: ReportRow; currency: Currency; field: 'sales' | 'profit' }) {
  const pair = field === 'sales' ? row.revenue : row.profit.total;
  return <Money value={pair[currency]} currency={currency} />;
}

/** "المبيعات وصافي الربح" (Option B): grouped bars, oldest on the right, current period darker. */
export function SalesChart({ className }: { className?: string | undefined }) {
  // Weekly / monthly totals need BF-07; the real API gives days only.
  const [group, setGroup] = useState<PeriodGroup>(capabilities.salesSeriesGroups ? 'week' : 'day');
  const [currency, setCurrency] = useState<Currency>('syp');
  const { range, starts } = useMemo(() => recentPeriods(group, PERIOD_COUNT[group], new Date()), [group]);
  const series = useSalesSeries(range, group);

  const data = useMemo<Datum[]>(() => {
    const byPeriod = new Map((series.data ?? []).map((row) => [row.period, row]));
    return starts.map((start, index) => {
      const row = byPeriod.get(start);
      const pick = (f: 'sales' | 'profit') =>
        row === undefined ? null : plotValue((f === 'sales' ? row.revenue : row.profit.total)[currency]);
      return {
        key: start,
        label: periodLabel(start, group),
        sales: pick('sales'),
        profit: pick('profit'),
        row,
        current: index === starts.length - 1,
      };
    });
  }, [series.data, starts, group, currency]);

  const latest = data.at(-1);
  const hasSales = data.some((d) => d.row !== undefined);

  return (
    <Card className={cn('flex flex-col gap-4', className)}>
      <CardHeader
        title={copy.title}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {capabilities.salesSeriesGroups && (
              <Segmented
                label={copy.groupLabel}
                value={group}
                onChange={setGroup}
                options={[
                  { value: 'day', label: copy.day },
                  { value: 'week', label: copy.week },
                  { value: 'month', label: copy.month },
                ]}
              />
            )}
            <Segmented
              label={copy.currencyLabel}
              value={currency}
              onChange={setCurrency}
              options={[
                { value: 'syp', label: copy.syp },
                { value: 'usd', label: copy.usd },
              ]}
            />
          </div>
        }
      />
      <ul className="flex gap-4 text-sm text-muted" aria-hidden="true">
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-primary-soft" />
          {copy.sales}
        </li>
        <li className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-success" />
          {copy.profit}
        </li>
      </ul>

      {series.isError && !series.data ? (
        <ErrorState
          message={series.error.message}
          retrying={series.isFetching}
          onRetry={() => {
            void series.refetch();
          }}
        />
      ) : !series.data ? (
        <LoadingRegion>
          <Skeleton className="h-56 w-full" />
        </LoadingRegion>
      ) : !hasSales ? (
        <EmptyState icon={ChartColumn} title={copy.noSales} description={copy.empty} />
      ) : (
        <>
          {/* Hidden from assistive tech and keyboard: SeriesTable below carries the same numbers. */}
          <div className="h-56" aria-hidden="true" data-testid="sales-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                accessibilityLayer={false}
                data={data}
                barGap={4}
                barCategoryGap="22%"
                margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
              >
                <XAxis dataKey="key" reversed hide />
                <YAxis hide domain={[0, 'auto']} />
                <Tooltip
                  cursor={{ className: 'fill-surface-alt' }}
                  isAnimationActive={false}
                  content={(props: TooltipContentProps) => <ChartTooltip {...props} currency={currency} />}
                />
                {/* Profit first: with the reversed (RTL) axis, sales sits on the right of each pair. */}
                <Bar
                  dataKey="profit"
                  isAnimationActive={chartAnimationsOn()}
                  shape={(props) => <TokenBar {...props} className="fill-success" />}
                />
                <Bar
                  dataKey="sales"
                  isAnimationActive={chartAnimationsOn()}
                  shape={(props) => (
                    <TokenBar
                      {...props}
                      // `index` skips periods without a bar, so read the datum itself.
                      className={
                        (props.payload as Datum | undefined)?.current === true
                          ? 'fill-primary'
                          : 'fill-primary-soft'
                      }
                    />
                  )}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-between gap-4 text-sm text-muted tabular-nums">
            <span>{copy.oldest[group]}</span>
            <span>
              {latest?.row ? (
                <>
                  {copy.current[group]}: <Amount row={latest.row} currency={currency} field="sales" />
                  {copy.profitJoin} <Amount row={latest.row} currency={currency} field="profit" />
                </>
              ) : (
                copy.currentEmpty(copy.current[group])
              )}
            </span>
          </div>
          <SeriesTable data={data} currency={currency} />
        </>
      )}
      <p className="text-sm text-muted">{copy.note}</p>
    </Card>
  );
}

function ChartTooltip({ active, payload, currency }: TooltipContentProps & { currency: Currency }) {
  const datum = payload[0]?.payload as Datum | undefined;
  if (!active || datum === undefined) return null;
  return (
    <div className="flex flex-col gap-1 rounded-tile border border-border bg-surface p-3 text-sm tabular-nums shadow-popover">
      <p className="font-semibold text-ink">{datum.label}</p>
      {datum.row ? (
        <>
          <p className="text-muted">
            {copy.sales}: <Amount row={datum.row} currency={currency} field="sales" />
          </p>
          <p className="text-muted">
            {copy.profit}:{' '}
            <span className="text-success-text">
              <Amount row={datum.row} currency={currency} field="profit" />
            </span>
          </p>
        </>
      ) : (
        <p className="text-muted">{copy.noSales}</p>
      )}
    </div>
  );
}

/** The chart's numbers for screen readers (the SVG is hidden from them). */
function SeriesTable({ data, currency }: { data: Datum[]; currency: Currency }) {
  return (
    <table className="sr-only">
      <caption>{copy.tableCaption}</caption>
      <thead>
        <tr>
          <th scope="col">{copy.period}</th>
          <th scope="col">{copy.sales}</th>
          <th scope="col">{copy.profit}</th>
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.key}>
            <th scope="row">{d.label}</th>
            <td>{d.row ? <Amount row={d.row} currency={currency} field="sales" /> : copy.noSales}</td>
            <td>{d.row ? <Amount row={d.row} currency={currency} field="profit" /> : copy.noSales}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
