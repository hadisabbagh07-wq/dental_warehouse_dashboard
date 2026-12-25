import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { repos } from '@/app/repos';
import { appRoutes } from '@/app/routes';
import { thisMonth, thisWeek } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { formatSyp, formatUsd } from '@/core/money';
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

function kpi(title: string) {
  const heading = screen.getByRole('heading', { level: 2, name: title });
  const card = heading.closest('section');
  if (!card) throw new Error(`no card for ${title}`);
  return card;
}

describe('OverviewPage – KPI row', () => {
  it('shows the server totals for today, the week and the month, formatted only', async () => {
    signIn();
    const now = new Date();
    const [week, month] = await Promise.all([
      repos.reports.dashboard(thisWeek(now)),
      repos.reports.dashboard(thisMonth(now)),
    ]);
    renderOverview();

    await waitFor(() => {
      expect(kpi(copy.kpi.month)).toHaveTextContent(formatUsd(month.period.revenue.usd));
    });
    expect(kpi(copy.kpi.today)).toHaveTextContent(formatUsd(month.today.revenue.usd));
    expect(kpi(copy.kpi.today)).toHaveTextContent(copy.kpi.invoices(month.today.invoices_count));
    expect(kpi(copy.kpi.week)).toHaveTextContent(formatUsd(week.period.revenue.usd));
    expect(kpi(copy.kpi.week)).toHaveTextContent(formatSyp(week.period.revenue.syp));
    expect(kpi(copy.kpi.profit)).toHaveTextContent(formatUsd(month.period.profit.total.usd));
    expect(kpi(copy.kpi.profit)).toHaveTextContent(/هامش \d+%/);
  });

  it('warns on the profit card when some units have no known cost', async () => {
    signIn();
    const month = await repos.reports.dashboard(thisMonth(new Date()));
    server.use(
      http.get('*/reports/dashboard', () =>
        ok({ ...month, period: { ...month.period, units_without_cost: 14 } }),
      ),
    );
    renderOverview();
    await waitFor(() => {
      expect(kpi(copy.kpi.profit)).toHaveTextContent('14 قطعة بدون سعر تكلفة');
    });
    expect(kpi(copy.kpi.month)).not.toHaveTextContent('بدون سعر تكلفة');
  });

  it('shows the v14 profit split on the profit card, as the server sends it', async () => {
    signIn();
    const month = await repos.reports.dashboard(thisMonth(new Date()));
    const profit = {
      from_list_prices: { usd: '135.40', syp: '19790' },
      from_price_adjustments: { usd: '-2.10', syp: '-300' },
      total: { usd: '133.30', syp: '19490' },
    };
    server.use(http.get('*/reports/dashboard', () => ok({ ...month, period: { ...month.period, profit } })));
    renderOverview();
    await waitFor(() => {
      expect(kpi(copy.kpi.profit)).toHaveTextContent(`${copy.kpi.fromListPrices}$135.40`);
    });
    const card = kpi(copy.kpi.profit);
    expect(card).toHaveTextContent(`${copy.kpi.fromAdjustments}-$2.10`);
    expect(card).toHaveTextContent(`${copy.kpi.profitTotal}$133.30`);
    expect(within(card).getByText('-$2.10').closest('[data-sign]')).toHaveClass('text-danger-text');
  });

  it('shows list-price and invoice-price sales with the server difference for today and the month', async () => {
    signIn();
    const month = await repos.reports.dashboard(thisMonth(new Date()));
    const row = (list: string, revenue: string, diff: string) => ({
      list_revenue: { usd: list, syp: '6610' },
      revenue: { usd: revenue, syp: '6910' },
      profit: { ...month.today.profit, from_price_adjustments: { usd: diff, syp: '300' } },
    });
    server.use(
      http.get('*/reports/dashboard', () =>
        ok({
          ...month,
          today: { ...month.today, ...row('49.90', '52.00', '2.10') },
          period: { ...month.period, ...row('340.00', '330.15', '-9.85') },
        }),
      ),
    );
    renderOverview();
    const card = await waitFor(() => kpi(copy.priceSplit.title));
    const today = await within(card).findByRole('heading', { level: 3, name: copy.priceSplit.today });
    const todayTile = today.parentElement;
    const monthTile = within(card).getByRole('heading', {
      level: 3,
      name: copy.priceSplit.month,
    }).parentElement;
    if (!todayTile || !monthTile) throw new Error('no tiles');
    expect(todayTile).toHaveTextContent(`${copy.priceSplit.listRevenue}$49.90`);
    expect(todayTile).toHaveTextContent(`${copy.priceSplit.revenue}$52.00`);
    expect(todayTile).toHaveTextContent(`${copy.priceSplit.difference}+$2.10`);
    expect(within(todayTile).getByText('+$2.10').closest('[data-sign]')).toHaveClass('text-success-text');
    expect(monthTile).toHaveTextContent(`${copy.priceSplit.difference}-$9.85`);
    expect(within(monthTile).getByText('-$9.85').closest('[data-sign]')).toHaveClass('text-danger-text');
  });

  it('shows one error with retry when the dashboard report fails, then recovers', async () => {
    signIn();
    let fails = true;
    server.use(
      http.get('*/reports/dashboard', () =>
        fails ? fail(500, 'server_error', 'تعذّر حساب التقرير.') : undefined,
      ),
    );
    renderOverview();
    expect(await screen.findByText('تعذّر حساب التقرير.')).toBeInTheDocument();
    fails = false;
    await userEvent.setup().click(screen.getByRole('button', { name: ar.states.retry }));
    await waitFor(() => {
      expect(kpi(copy.kpi.month)).toHaveTextContent('$');
    });
  });
});

describe('OverviewPage – exchange rate', () => {
  const rate = ar.rate;

  async function openDialog() {
    signIn();
    renderOverview();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: copy.rate.edit }));
    const dialog = await screen.findByRole('dialog', { name: rate.dialogTitle });
    return { user, dialog };
  }

  /** Types the rate, reviews "old → new", then confirms. */
  async function typeAndConfirm(
    user: ReturnType<typeof userEvent.setup>,
    dialog: HTMLElement,
    typed: string,
  ) {
    await user.type(within(dialog).getByLabelText(rate.field), typed);
    await user.click(within(dialog).getByRole('button', { name: rate.review }));
    await user.click(await within(dialog).findByRole('button', { name: rate.save }));
  }

  it('shows the current rate from the server', async () => {
    signIn();
    renderOverview();
    expect(await screen.findByText('133 ل.س')).toBeInTheDocument();
  });

  it('validates the new rate before the review step', async () => {
    const { user, dialog } = await openDialog();
    const review = within(dialog).getByRole('button', { name: rate.review });
    await user.click(review);
    expect(await within(dialog).findByText(rate.required)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(rate.field), '0');
    await user.click(review);
    expect(await within(dialog).findByText(rate.invalid)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: rate.save })).toBeNull();
  });

  it('confirms old → new and that the server reprices SYP prices; "تعديل الرقم" goes back', async () => {
    let calls = 0;
    server.use(
      http.post('*/exchange-rates', () => {
        calls += 1;
        return undefined;
      }),
    );
    const { user, dialog } = await openDialog();
    await user.type(within(dialog).getByLabelText(rate.field), '135');
    await user.click(within(dialog).getByRole('button', { name: rate.review }));
    expect(await within(dialog).findByRole('group', { name: rate.change('133', '135') })).toBeVisible();
    expect(dialog).toHaveAccessibleDescription(rate.confirmBody);
    expect(calls).toBe(0);
    await user.click(within(dialog).getByRole('button', { name: rate.back }));
    expect(within(dialog).getByLabelText(rate.field)).toHaveValue('135');
    expect(calls).toBe(0);
  });

  it('sends the rate exactly as typed (Arabic digits and separators normalised), then shows the server message', async () => {
    const bodies: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/exchange-rates')) {
        void request
          .clone()
          .text()
          .then((body) => bodies.push(body));
      }
    });
    const { user, dialog } = await openDialog();
    await typeAndConfirm(user, dialog, '١٣٬٢٠٠٫٥٠');

    expect(
      await screen.findByText('تم تحديث سعر الصرف وأعيد تسعير المنتجات والمسودات المفتوحة.'),
    ).toBeInTheDocument();
    expect(bodies).toEqual(['{"usd_to_syp":"13200.50"}']);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(await screen.findByText('13,200.5 ل.س')).toBeInTheDocument();
    server.events.removeAllListeners();
  });

  it('puts a server 422 back on the field', async () => {
    server.use(
      http.post('*/exchange-rates', () =>
        fail(422, 'validation_failed', 'خطأ.', { usd_to_syp: ['السعر خارج الحدود المسموحة.'] }),
      ),
    );
    const { user, dialog } = await openDialog();
    await typeAndConfirm(user, dialog, '999999');
    expect(await within(dialog).findByText('السعر خارج الحدود المسموحة.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(rate.field)).toBeVisible();
  });

  it('never retries the POST on a server error and keeps the dialog open', async () => {
    let calls = 0;
    server.use(
      http.post('*/exchange-rates', () => {
        calls += 1;
        return fail(503, 'unavailable', 'الخادم غير متاح حالياً.');
      }),
    );
    const { user, dialog } = await openDialog();
    await typeAndConfirm(user, dialog, '13100');
    expect(await within(dialog).findByText('الخادم غير متاح حالياً.')).toBeInTheDocument();
    expect(calls).toBe(1);
  });
});

describe('OverviewPage – sales chart', () => {
  function table() {
    return screen.getByRole('table', { name: copy.chart.tableCaption, hidden: true });
  }

  it('shows 12 weeks by default in SYP, and switches period and currency', async () => {
    const groups: string[] = [];
    server.events.on('request:start', ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/reports/sales-series')) groups.push(url.searchParams.get('group') ?? '');
    });
    signIn();
    renderOverview();
    await waitFor(() => {
      expect(within(table()).getAllByRole('row', { hidden: true })).toHaveLength(13);
    });
    expect(table()).toHaveTextContent('ل.س');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: copy.chart.day }));
    await waitFor(() => {
      expect(within(table()).getAllByRole('row', { hidden: true })).toHaveLength(15);
    });
    expect(screen.getByRole('button', { name: copy.chart.day })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: copy.chart.usd }));
    expect(table()).toHaveTextContent('$');
    expect(table()).not.toHaveTextContent('ل.س');
    expect(groups).toEqual(['week', 'day']);
    server.events.removeAllListeners();
  });

  it('shows an empty state when there are no sales in the period', async () => {
    server.use(http.get('*/reports/sales-series', () => okEmpty()));
    signIn();
    renderOverview();
    expect(await screen.findByText(copy.chart.empty)).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    server.use(http.get('*/reports/sales-series', () => fail(500, 'server_error', 'تعذّر تحميل المبيعات.')));
    signIn();
    renderOverview();
    expect(await screen.findByText('تعذّر تحميل المبيعات.')).toBeInTheDocument();
  });
});

function okEmpty() {
  return new Response(JSON.stringify({ success: true, code: 200, message: 'ok', data: [] }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
