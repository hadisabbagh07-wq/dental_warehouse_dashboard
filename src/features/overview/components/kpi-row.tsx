import { CalendarDays, ChartColumn, ReceiptText, TrendingUp } from 'lucide-react';
import { useMemo } from 'react';
import { thisMonth, thisWeek } from '@/core/dates';
import { formatPercent, formatSyp } from '@/core/money';
import { ErrorState } from '@/core/ui/states';
import { useDashboard } from '@/features/reports/hooks/use-reports';
import { overviewCopy } from '../copy';
import { KpiCard } from './kpi-card';
import { RateCard } from './rate-card';

const copy = overviewCopy.kpi;

/**
 * Rate card + sales today / week / month + profit of the month. Two `GET /reports/dashboard`
 * calls (week and month ranges); every figure shown is the server's own (api_contract §11).
 */
export function KpiRow() {
  const now = useMemo(() => new Date(), []);
  const week = useDashboard(thisWeek(now));
  const month = useDashboard(thisMonth(now));

  const failed = week.error ?? month.error;
  const today = month.data?.today;
  const monthRow = month.data?.period;
  const weekRow = week.data?.period;

  return (
    <div className="grid grid-cols-3 gap-4 desktop:grid-cols-5">
      <div className="row-span-2 desktop:row-span-1">
        <RateCard />
      </div>
      {failed ? (
        <ErrorState
          className="col-span-2 row-span-2 rounded-card border border-border bg-surface desktop:col-span-4 desktop:row-span-1"
          message={failed.message}
          retrying={week.isFetching || month.isFetching}
          onRetry={() => {
            void week.refetch();
            void month.refetch();
          }}
        />
      ) : (
        <>
          <KpiCard
            title={copy.today}
            icon={ReceiptText}
            tone="primary"
            value={today?.revenue.usd}
            detail={today && `${formatSyp(today.revenue.syp)}، ${copy.invoices(today.invoices_count)}`}
          />
          <KpiCard
            title={copy.week}
            icon={ChartColumn}
            tone="violet"
            value={weekRow?.revenue.usd}
            detail={weekRow && formatSyp(weekRow.revenue.syp)}
          />
          <KpiCard
            title={copy.month}
            icon={CalendarDays}
            tone="warning"
            value={monthRow?.revenue.usd}
            detail={monthRow && formatSyp(monthRow.revenue.syp)}
          />
          <KpiCard
            title={copy.profit}
            icon={TrendingUp}
            tone="success"
            value={monthRow?.profit.total.usd}
            detail={
              monthRow && (
                <>
                  {`${formatSyp(monthRow.profit.total.syp)}، ${
                    monthRow.margin_percent === null
                      ? copy.noMargin
                      : copy.margin(formatPercent(monthRow.margin_percent))
                  }`}
                  {(monthRow.units_without_cost ?? 0) > 0 && (
                    <span className="block text-warning-text">
                      {copy.withoutCost(monthRow.units_without_cost ?? 0)}
                    </span>
                  )}
                </>
              )
            }
          />
        </>
      )}
    </div>
  );
}
