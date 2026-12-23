import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { repos } from '@/app/repos';
import { appRoutes } from '@/app/routes';
import { thisMonth } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { formatPercent, formatUsd } from '@/core/money';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail, ok } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { overviewCopy as copy } from '../copy';

function signIn() {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
}

const renderOverview = () => renderAuth('/', appRoutes());

async function list(title: string) {
  return screen.findByRole('list', { name: title });
}

describe('OverviewPage – product lists', () => {
  beforeEach(() => {
    capabilities.stagnantProducts = true;
  });

  it('shows the four best sellers of the month with units and sales from the server', async () => {
    signIn();
    const rows = await repos.reports.topProducts(thisMonth(new Date()), 'quantity', 4);
    renderOverview();
    const items = within(await list(copy.products.bestTitle)).getAllByRole('listitem');
    expect(items).toHaveLength(rows.length);
    rows.forEach((row, i) => {
      expect(items[i]).toHaveTextContent(row.product_name);
      expect(items[i]).toHaveTextContent(copy.products.units(row.units_sold));
      expect(items[i]).toHaveTextContent(formatUsd(row.revenue.usd));
    });
  });

  it('shows the most profitable products with the server profit and margin', async () => {
    signIn();
    const rows = await repos.reports.topProducts(thisMonth(new Date()), 'profit', 4);
    renderOverview();
    const items = within(await list(copy.products.profitTitle)).getAllByRole('listitem');
    const first = rows[0];
    if (!first?.margin_percent) throw new Error('no profit rows');
    expect(items[0]).toHaveTextContent(formatUsd(first.profit.total.usd));
    expect(items[0]).toHaveTextContent(copy.products.margin(formatPercent(first.margin_percent)));
  });

  it('lists stagnant products with their last sale or "never sold"', async () => {
    signIn();
    renderOverview();
    const stagnant = await list(copy.products.stagnantTitle);
    expect(stagnant).toHaveTextContent(copy.products.neverSold);
    expect(stagnant).toHaveTextContent(/آخر بيع قبل \d+ يوماً/);
  });

  it('shows an empty state that says what happens next when nothing sold this month', async () => {
    signIn();
    server.use(http.get('*/reports/top-products', () => ok([])));
    renderOverview();
    await waitFor(() => {
      expect(screen.getAllByText(copy.products.emptySales)).toHaveLength(2);
    });
  });

  it('shows an error with retry for a failed list, then recovers', async () => {
    signIn();
    let fails = true;
    server.use(
      http.get('*/reports/stagnant-products', () =>
        fails ? fail(500, 'server_error', 'تعذّر جلب المنتجات الراكدة.') : undefined,
      ),
    );
    renderOverview();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('تعذّر جلب المنتجات الراكدة.');
    fails = false;
    await userEvent.setup().click(within(alert).getByRole('button', { name: ar.states.retry }));
    expect(await list(copy.products.stagnantTitle)).toBeInTheDocument();
  });
});

describe('OverviewPage – low stock alerts', () => {
  it('shows the server total and the lowest products, with a link to purchases', async () => {
    signIn();
    const page = await repos.products.lowStock(4);
    renderOverview();
    const items = within(await list(copy.lowStock.title)).getAllByRole('listitem');
    expect(items).toHaveLength(page.items.length);
    const first = page.items[0];
    if (!first) throw new Error('no low-stock products');
    expect(items[0]).toHaveTextContent(first.name);
    expect(items[0]).toHaveTextContent(copy.lowStock.left(first.stock_quantity));
    expect(items[0]).toHaveTextContent(copy.lowStock.detail(first.product_code, first.min_stock_alert));
    expect(screen.getByText(copy.lowStock.count(page.pagination.total))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.lowStock.purchase })).toHaveAttribute('href', '/stock');
  });

  it('says all products are above the minimum when nothing is low', async () => {
    signIn();
    server.use(
      http.get('*/products', () =>
        ok({ items: [], pagination: { current_page: 1, last_page: 1, per_page: 4, total: 0 } }),
      ),
    );
    renderOverview();
    expect(await screen.findByText(copy.lowStock.empty)).toBeInTheDocument();
  });
});

describe('daysText / lowStock.count copy', () => {
  it('agrees with the number', async () => {
    const { daysText } = await import('../copy');
    expect([0, 1, 2, 3, 11].map(daysText)).toEqual(['اليوم', 'يوم واحد', 'يومين', '3 أيام', '11 يوماً']);
    expect([1, 2, 6, 12].map(copy.lowStock.count)).toEqual(['منتج واحد', 'منتجان', '6 منتجات', '12 منتجاً']);
  });
});
