import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { transport } from '@/app/api';
import { repos } from '@/app/repos';
import { appRoutes } from '@/app/routes';
import { thisMonth } from '@/core/dates';
import { formatUsd } from '@/core/money';
import { authDb, fakeUsers } from '@/fake/db/users';
import { ok } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { piecesText, reportsCopy as copy } from '../copy';

function open(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

/** Records the query of each request to a path. */
function watch(path: string) {
  const seen: URLSearchParams[] = [];
  server.use(
    http.get(path, ({ request }) => {
      seen.push(new URL(request.url).searchParams);
      return undefined;
    }),
  );
  return seen;
}

const tabs = () => within(screen.getByRole('navigation', { name: copy.page.sections }));

const footer = (table: HTMLElement) => {
  const foot = table.querySelector('tfoot');
  if (!foot) throw new Error('no footer');
  return foot;
};

describe('Reports (Phase 9)', () => {
  it('shows sales per day this month with the server total in the footer', async () => {
    const totals = watch('*/reports/dashboard');
    open('/reports');
    const table = await screen.findByRole('table', { name: copy.sales.caption });
    const month = thisMonth(new Date());
    const dashboard = await repos.reports.dashboard(month);
    expect(within(footer(table)).getByText(formatUsd(dashboard.period.revenue.usd))).toBeInTheDocument();
    expect(within(footer(table)).getByText(formatUsd(dashboard.period.profit.total.usd))).toBeInTheDocument();
    expect(totals.at(-1)?.get('from')).toBe(month.from);
    expect(totals.at(-1)?.get('to')).toBe(month.to);
    // v14 groups by day (default), week or month (BF-07 done).
    expect(screen.getByRole('group', { name: copy.sales.group })).toBeInTheDocument();
  });

  it('groups by week', async () => {
    const series = watch('*/reports/sales-series');
    const user = userEvent.setup();
    open('/reports');
    await screen.findByRole('table', { name: copy.sales.caption });
    await user.click(screen.getByRole('button', { name: copy.sales.week }));
    await waitFor(() => {
      expect(series.at(-1)?.get('group')).toBe('week');
    });
    expect((await screen.findAllByText(/^أسبوع /)).length).toBeGreaterThan(0);
  });

  it('keeps the week labels on the week rows while the month rows load', async () => {
    const gate = { open: (): void => undefined };
    const monthHeld = new Promise((resolve) => {
      gate.open = () => {
        resolve(true);
      };
    });
    server.use(
      http.get('*/reports/sales-series', async ({ request }) => {
        if (new URL(request.url).searchParams.get('group') === 'month') await monthHeld;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    open('/reports');
    await screen.findByRole('table', { name: copy.sales.caption });
    await user.click(screen.getByRole('button', { name: copy.sales.week }));
    await screen.findAllByText(/^أسبوع /);
    await user.click(screen.getByRole('button', { name: copy.sales.month }));
    const table = screen.getByRole('table', { name: copy.sales.caption });
    const body = () => {
      const tbody = table.querySelector('tbody');
      if (!tbody) throw new Error('no table body');
      return tbody;
    };
    const names = () =>
      within(body())
        .getAllByRole('rowheader')
        .map((th) => th.textContent);
    expect(names().length).toBeGreaterThan(0);
    expect(names().every((name) => name.startsWith('أسبوع '))).toBe(true);
    gate.open();
    await waitFor(() => {
      expect(names().some((name) => name.startsWith('أسبوع '))).toBe(false);
    });
  });

  it('sends a custom range and refuses a reversed one without calling the server', async () => {
    const sellers = watch('*/reports/sellers');
    const user = userEvent.setup();
    open('/reports/sellers');
    await screen.findByRole('table', { name: copy.sellers.caption });
    await user.selectOptions(screen.getByLabelText(copy.range.preset), 'custom');
    fireEvent.change(screen.getByLabelText(copy.range.from), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText(copy.range.to), { target: { value: '2026-11-30' } });
    await waitFor(() => {
      expect(sellers.at(-1)?.get('from')).toBe('2026-11-01');
    });
    expect(sellers.at(-1)?.get('to')).toBe('2026-11-30');
    expect(screen.getByText(/من 1 تشرين الثاني 2026 إلى 30 تشرين الثاني 2026/)).toBeInTheDocument();

    const calls = sellers.length;
    fireEvent.change(screen.getByLabelText(copy.range.from), { target: { value: '2026-12-10' } });
    expect(await screen.findAllByText(copy.range.invalid)).not.toHaveLength(0);
    expect(screen.queryByRole('table', { name: copy.sellers.caption })).not.toBeInTheDocument();
    expect(sellers).toHaveLength(calls);
  });

  it('keeps the period when switching reports', async () => {
    const user = userEvent.setup();
    open('/reports?range=last30');
    await screen.findByRole('table', { name: copy.sales.caption });
    await user.click(tabs().getByRole('link', { name: copy.page.customers }));
    expect(await screen.findByRole('table', { name: copy.customers.caption })).toBeInTheDocument();
    expect(screen.getByLabelText(copy.range.preset)).toHaveValue('last30');
  });

  it('notes units sold without a known cost under the margin (v14 units_without_cost)', async () => {
    const superAdmin = fakeUsers[0];
    if (!superAdmin) throw new Error('no fake super admin');
    transport.startSession(authDb.issueToken(superAdmin));
    const sellers = await repos.reports.sellers(thisMonth(new Date()));
    const [first, second] = sellers;
    if (!first || !second) throw new Error('need two sellers');
    server.use(
      http.get('*/reports/sellers', () =>
        ok([
          { ...first, units_without_cost: 3 },
          { ...second, units_without_cost: 0 },
        ]),
      ),
    );
    open('/reports/sellers');
    const table = await screen.findByRole('table', { name: copy.sellers.caption });
    const rows = within(table).getAllByRole('row');
    const firstRow = rows.find((r) => r.textContent.includes(first.seller_name));
    const secondRow = rows.find((r) => r.textContent.includes(second.seller_name));
    expect(firstRow).toHaveTextContent(copy.table.withoutCost(3));
    expect(firstRow).toHaveTextContent('3 قطع بدون سعر تكلفة');
    expect(secondRow).not.toHaveTextContent('بدون سعر تكلفة');
  });

  it('splits list-price and invoice-price sales on the sales and workers reports only', async () => {
    const superAdmin = fakeUsers[0];
    if (!superAdmin) throw new Error('no fake super admin');
    transport.startSession(authDb.issueToken(superAdmin));
    const [first] = await repos.reports.sellers(thisMonth(new Date()));
    if (!first) throw new Error('need a seller');
    server.use(
      http.get('*/reports/sellers', () =>
        ok([
          {
            ...first,
            list_revenue: { usd: '124.80', syp: '18240' },
            revenue: { usd: '122.70', syp: '17940' },
            profit: { ...first.profit, from_price_adjustments: { usd: '-2.10', syp: '-300' } },
          },
        ]),
      ),
    );
    open('/reports/sellers');
    const table = await screen.findByRole('table', { name: copy.sellers.caption });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual([
      copy.sellers.name,
      copy.table.invoices,
      copy.table.units,
      copy.table.listRevenue,
      copy.table.invoiceRevenue,
      copy.table.difference,
      copy.table.cost,
      copy.table.profit,
      copy.table.margin,
    ]);
    const row = within(table).getByRole('rowheader', { name: first.seller_name }).closest('tr');
    expect(row).toHaveTextContent('$124.80');
    expect(row).toHaveTextContent('$122.70');
    expect(row).toHaveTextContent('-$2.10');
    expect(footer(table).querySelector('[data-sign]')).not.toBeNull();
  });

  it('keeps the plain sales column on the other reports', async () => {
    open('/reports/categories');
    const table = await screen.findByRole('table', { name: copy.categories.caption });
    expect(within(table).getByRole('columnheader', { name: copy.table.revenue })).toBeInTheDocument();
    expect(within(table).queryByRole('columnheader', { name: copy.table.listRevenue })).toBeNull();
  });

  it('words piece counts in plain Arabic', () => {
    expect(piecesText(1)).toBe('قطعة واحدة');
    expect(piecesText(2)).toBe('قطعتان');
    expect(piecesText(10)).toBe('10 قطع');
    expect(piecesText(11)).toBe('11 قطعة');
  });

  it('ranks top products by quantity or by profit, without a total', async () => {
    const products = watch('*/reports/top-products');
    const user = userEvent.setup();
    open('/reports/products');
    const byQuantity = await screen.findByRole('table', { name: copy.products.caption(false) });
    expect(byQuantity.querySelector('tfoot')).toBeNull();
    expect(products.at(-1)?.get('sort')).toBe('quantity');
    await user.click(screen.getByRole('button', { name: copy.products.byProfit }));
    expect(await screen.findByRole('table', { name: copy.products.caption(true) })).toBeInTheDocument();
    expect(products.at(-1)?.get('sort')).toBe('profit');
  });

  it('shows sales per main category (v14, BF-41 done), with its tab', async () => {
    open('/reports/categories');
    const table = await screen.findByRole('table', { name: copy.categories.caption });
    expect(within(table).getByRole('rowheader', { name: 'أسنان' })).toBeInTheDocument();
    expect(within(table).getAllByRole('row')).toHaveLength(1 + 6 + 1);
    expect(tabs().getByRole('link', { name: copy.page.categories })).toBeInTheDocument();
  });

  it('values the stock at cost from the server', async () => {
    open('/reports/inventory');
    const table = await screen.findByRole('table', { name: copy.inventory.caption });
    const inventory = await repos.stock.inventory();
    expect(within(footer(table)).getByText(formatUsd(inventory.stock_value.at_cost.usd))).toBeInTheDocument();
  });

  it('lists open debts with the server summary and filters overdue ones', async () => {
    const debts = watch('*/reports/debts');
    const user = userEvent.setup();
    open('/reports/debts');
    await screen.findByRole('table', { name: copy.debts.caption });
    const { summary } = await repos.debts.invoices({
      page: 1,
      customer: '',
      overdue: false,
      sort: 'remaining',
    });
    const remaining = screen.getByText(copy.debts.remaining, { selector: 'dt' }).nextElementSibling;
    expect(remaining).toHaveTextContent(formatUsd(summary.remaining.usd));
    await user.click(screen.getByLabelText(copy.debts.overdueOnly));
    await waitFor(() => {
      expect(debts.at(-1)?.get('overdue')).toBe('1');
    });
  });

  it('shows the error state and retries', { timeout: 15000 }, async () => {
    // Fails the first load and its two automatic GET retries.
    let failures = 3;
    server.use(
      http.get('*/reports/sellers', () => {
        if (failures === 0) return undefined;
        failures -= 1;
        return new Response(null, { status: 500 });
      }),
    );
    const user = userEvent.setup();
    open('/reports/sellers');
    await user.click(await screen.findByRole('button', { name: 'إعادة المحاولة' }, { timeout: 8000 }));
    expect(await screen.findByRole('table', { name: copy.sellers.caption })).toBeInTheDocument();
  });

  it('prints the report', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const user = userEvent.setup();
    open('/reports');
    await screen.findByRole('table', { name: copy.sales.caption });
    await user.click(screen.getByRole('button', { name: copy.page.print }));
    expect(print).toHaveBeenCalledOnce();
  });
});
