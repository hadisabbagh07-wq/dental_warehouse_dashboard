import type { ReactNode } from 'react';
import { formatPercent } from '@/core/money';
import { MoneyStack } from '@/core/ui/money-stack';
import { SignedMoneyStack } from '@/core/ui/signed-money';
import type { ReportRow } from '../api/schemas';
import { reportsCopy } from '../copy';

const copy = reportsCopy.table;

export interface ReportTableRow {
  key: string;
  /** First column (row header): the period, seller, customer, category or product. */
  name: ReactNode;
  row: ReportRow;
}

const th = 'py-2 pe-4 text-start font-medium';
const td = 'py-3 pe-4 align-top';

function Cells({ row, priceSplit }: { row: ReportRow; priceSplit: boolean }) {
  return (
    <>
      <td className={`${td} tabular-nums`}>{row.invoices_count}</td>
      <td className={`${td} tabular-nums`}>{row.units_sold}</td>
      {priceSplit && (
        <td className={td}>
          <MoneyStack value={row.list_revenue} />
        </td>
      )}
      <td className={td}>
        <MoneyStack value={row.revenue} />
      </td>
      {priceSplit && (
        <td className={td}>
          <SignedMoneyStack value={row.profit.from_price_adjustments} />
        </td>
      )}
      <td className={td}>
        <MoneyStack value={row.cost} />
      </td>
      <td className={td}>
        <MoneyStack value={row.profit.total} strong />
      </td>
      <td className={`${td} text-ink tabular-nums`}>
        {row.margin_percent === null ? copy.noMargin : formatPercent(row.margin_percent)}
        <WithoutCost count={row.units_without_cost} />
      </td>
    </>
  );
}

/** v14 `units_without_cost`: cost, profit and margin leave these units out, so say so. */
export function WithoutCost({ count }: { count: number | undefined }) {
  if (count === undefined || count === 0) return null;
  return <p className="text-sm text-warning-text">{copy.withoutCost(count)}</p>;
}

/**
 * One report as a table: every figure, and the footer total, comes from the server
 * (`ReportRow`, docs/api_contract.md §8). Nothing is added up here.
 */
export function ReportTable({
  caption,
  nameHeader,
  rows,
  total,
  priceSplit = false,
}: {
  caption: string;
  nameHeader: string;
  rows: readonly ReportTableRow[];
  /** The server's total for the whole period (`/reports/dashboard` → `period`). */
  total?: ReportRow | undefined;
  /**
   * v14 split: list-price sales, invoice-price sales and the difference as the server sends it
   * (`profit.from_price_adjustments`). Shown on the sales and workers reports.
   */
  priceSplit?: boolean;
}) {
  return (
    // Focusable so the table can be scrolled sideways with the keyboard at 1024 px (axe
    // scrollable-region-focusable); named after the table.
    <div
      className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className={th}>
              {nameHeader}
            </th>
            <th scope="col" className={th}>
              {copy.invoices}
            </th>
            <th scope="col" className={th}>
              {copy.units}
            </th>
            {priceSplit && (
              <th scope="col" className={th}>
                {copy.listRevenue}
              </th>
            )}
            <th scope="col" className={th}>
              {priceSplit ? copy.invoiceRevenue : copy.revenue}
            </th>
            {priceSplit && (
              <th scope="col" className={th}>
                {copy.difference}
              </th>
            )}
            <th scope="col" className={th}>
              {copy.cost}
            </th>
            <th scope="col" className={th}>
              {copy.profit}
            </th>
            <th scope="col" className={th}>
              {copy.margin}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.key} className="border-b border-border last:border-b-0 print:break-inside-avoid">
              <th scope="row" className={`${td} text-start font-semibold text-ink`}>
                {item.name}
              </th>
              <Cells row={item.row} priceSplit={priceSplit} />
            </tr>
          ))}
        </tbody>
        {total !== undefined && (
          <tfoot>
            <tr className="border-t-2 border-border bg-surface-alt print:break-inside-avoid">
              <th scope="row" className={`${td} text-start font-bold text-ink`}>
                <span className="flex flex-col gap-1">
                  {copy.total}
                  <span className="text-sm font-normal text-muted">{copy.totalHint}</span>
                </span>
              </th>
              <Cells row={total} priceSplit={priceSplit} />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
