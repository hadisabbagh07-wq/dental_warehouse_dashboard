import { ReceiptText, SearchX } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatDate } from '@/core/dates';
import { CheckboxField } from '@/core/ui/checkbox-field';
import { TextField } from '@/core/ui/field';
import { MoneyStack } from '@/core/ui/money-stack';
import { Pagination } from '@/core/ui/pagination';
import { Pill } from '@/core/ui/pill';
import { EmptyState } from '@/core/ui/states';
import { useDebouncedText } from '@/core/ui/use-debounced-text';
import type { DebtInvoiceFilters } from '@/features/debts/api/schemas';
import { useDebtInvoices } from '@/features/debts/hooks/use-debts';
import { useInventory } from '@/features/stock/hooks/use-stock';
import { ReportCard, ReportState } from '../components/report-card';
import { reportsCopy } from '../copy';

const th = 'py-2 pe-4 text-start font-medium';
const td = 'py-3 pe-4 align-top';

/** Inventory valuation now (`GET /reports/inventory`): super admin sees it at cost. */
export function InventoryReportPage() {
  const copy = reportsCopy.inventory;
  const inventory = useInventory();
  const queries = [inventory];
  const data = inventory.data;
  return (
    <ReportCard title={copy.title} note={copy.atCostHint}>
      <ReportState queries={queries}>
        {data && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{copy.caption}</caption>
              <thead>
                <tr className="border-b border-border text-muted">
                  <th scope="col" className={th}>
                    {copy.figure}
                  </th>
                  <th scope="col" className={th}>
                    {copy.value}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    [copy.products, data.products_total],
                    [copy.active, data.products_active],
                    [copy.low, data.low_stock_count],
                    [copy.out, data.out_of_stock_count],
                  ] as const
                ).map(([label, count]) => (
                  <tr key={label} className="border-b border-border">
                    <th scope="row" className={`${td} text-start font-semibold text-ink`}>
                      {label}
                    </th>
                    <td className={`${td} text-ink tabular-nums`}>{count}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-surface-alt">
                  <th scope="row" className={`${td} text-start font-bold text-ink`}>
                    {copy.atCost}
                  </th>
                  <td className={td}>
                    <MoneyStack value={data.stock_value.at_cost} strong />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ReportState>
    </ReportCard>
  );
}

const INITIAL: DebtInvoiceFilters = { page: 1, customer: '', overdue: false, sort: 'remaining' };

/** Open debts now (`GET /reports/debts`): server summary, then each invoice with a debt. */
export function DebtsReportPage() {
  const copy = reportsCopy.debts;
  const [filters, setFilters] = useState(INITIAL);
  const debts = useDebtInvoices(filters);
  const change = (changes: Partial<DebtInvoiceFilters>) => {
    setFilters((current) => ({ ...current, page: 1, ...changes }));
  };
  const [customer, setCustomer] = useDebouncedText(filters.customer, (text) => {
    change({ customer: text });
  });
  const filtered = filters.customer !== '' || filters.overdue;
  const queries = [debts];
  const data = debts.data;
  let body = null;
  if (data) {
    const { summary, invoices } = data;
    body = (
      <div className="flex flex-col gap-4">
        <dl className="grid grid-cols-5 gap-3" aria-label={copy.summary}>
          {(
            [
              [copy.invoicesCount, summary.invoices_count],
              [copy.debtorsCount, summary.debtors_count],
            ] as const
          ).map(([label, count]) => (
            <div key={label} className="flex flex-col gap-1 rounded-tile border border-border p-4">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="text-lg font-bold text-ink tabular-nums">{count}</dd>
            </div>
          ))}
          {(
            [
              [copy.total, summary.total],
              [copy.paid, summary.paid],
              [copy.remaining, summary.remaining],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 rounded-tile border border-border p-4">
              <dt className="text-sm text-muted">{label}</dt>
              <dd>
                <MoneyStack value={value} strong />
              </dd>
            </div>
          ))}
        </dl>
        {invoices.items.length === 0 ? (
          <EmptyState
            icon={filtered ? SearchX : ReceiptText}
            title={filtered ? copy.noMatch : copy.empty}
            description={filtered ? copy.noMatchHint : copy.emptyHint}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">{copy.caption}</caption>
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th scope="col" className={th}>
                      {copy.invoice}
                    </th>
                    <th scope="col" className={th}>
                      {copy.customer}
                    </th>
                    <th scope="col" className={th}>
                      {copy.due}
                    </th>
                    <th scope="col" className={th}>
                      {copy.total}
                    </th>
                    <th scope="col" className={th}>
                      {copy.paid}
                    </th>
                    <th scope="col" className={th}>
                      {copy.remaining}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.items.map((row) => (
                    <tr
                      key={row.invoice_id}
                      className="border-b border-border last:border-b-0 print:break-inside-avoid"
                    >
                      <th scope="row" className={`${td} text-start font-normal whitespace-nowrap`}>
                        <span className="flex flex-col items-start gap-1">
                          <Link
                            to={`/invoices/${String(row.invoice_id)}`}
                            className="font-semibold text-ink hover:text-primary-strong hover:underline"
                          >
                            <bdi dir="ltr">{row.invoice_number}</bdi>
                          </Link>
                          <span className="text-muted">{formatDate(row.finalized_at)}</span>
                        </span>
                      </th>
                      <td className={`${td} text-ink`}>{row.customer?.name ?? copy.walkIn}</td>
                      <td className={td}>
                        <span className="flex flex-col items-start gap-1 whitespace-nowrap text-ink">
                          {row.due_date === null ? '—' : formatDate(row.due_date)}
                          {row.is_overdue && <Pill tone="danger">{copy.overdue}</Pill>}
                        </span>
                      </td>
                      <td className={td}>
                        <MoneyStack value={row.total} />
                      </td>
                      <td className={td}>
                        <MoneyStack value={row.paid} />
                      </td>
                      <td className={td}>
                        <MoneyStack value={row.remaining} strong />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="print:hidden">
              <Pagination
                label={copy.caption}
                page={invoices.pagination.current_page}
                lastPage={invoices.pagination.last_page}
                total={invoices.pagination.total}
                onChange={(page) => {
                  setFilters((current) => ({ ...current, page }));
                }}
              />
            </div>
          </>
        )}
      </div>
    );
  }
  return (
    <ReportCard
      title={copy.caption}
      note={copy.note}
      busy={debts.isPlaceholderData}
      filters={
        <>
          <TextField
            label={copy.customerSearch}
            type="search"
            className="w-56"
            value={customer}
            onChange={(event) => {
              setCustomer(event.target.value);
            }}
          />
          <CheckboxField
            label={copy.overdueOnly}
            checked={filters.overdue}
            onChange={(event) => {
              change({ overdue: event.target.checked });
            }}
          />
        </>
      }
    >
      <ReportState queries={queries}>{body}</ReportState>
    </ReportCard>
  );
}
