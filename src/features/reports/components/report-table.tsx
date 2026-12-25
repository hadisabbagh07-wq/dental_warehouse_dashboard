import type { ReactNode } from 'react';
import { formatPercent } from '@/core/money';
import { MoneyStack } from '@/core/ui/money-stack';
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

function Cells({ row }: { row: ReportRow }) {
  return (
    <>
      <td className={`${td} tabular-nums`}>{row.invoices_count}</td>
      <td className={`${td} tabular-nums`}>{row.units_sold}</td>
      <td className={td}>
        <MoneyStack value={row.revenue} />
      </td>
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
}: {
  caption: string;
  nameHeader: string;
  rows: readonly ReportTableRow[];
  /** The server's total for the whole period (`/reports/dashboard` → `period`). */
  total?: ReportRow | undefined;
}) {
  return (
    <div className="overflow-x-auto">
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
            <th scope="col" className={th}>
              {copy.revenue}
            </th>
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
              <Cells row={item.row} />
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
              <Cells row={total} />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
