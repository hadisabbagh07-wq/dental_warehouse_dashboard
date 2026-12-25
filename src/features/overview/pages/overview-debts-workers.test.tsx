import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { repos } from '@/app/repos';
import { appRoutes } from '@/app/routes';
import { daysSince, thisMonth } from '@/core/dates';
import { ar } from '@/core/i18n/ar';
import { formatPercent, formatRate, formatSyp, formatUsd, toDecimal } from '@/core/money';
import { exchangeRatesDb } from '@/fake/db/exchange-rates';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail, ok } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { daysText, overviewCopy as copy } from '../copy';

function signIn() {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
}

const renderOverview = () => renderAuth('/', appRoutes());

function card(title: string) {
  const heading = screen.getByRole('heading', { level: 2, name: title });
  const section = heading.closest('section');
  if (!section) throw new Error(`no card for ${title}`);
  return section;
}

describe('OverviewPage – debts', () => {
  it('shows the server total, the four age buckets and the biggest debtors', async () => {
    signIn();
    const [summary, debtors, aging] = await Promise.all([
      repos.debts.summary(),
      repos.debts.topDebtors(4),
      repos.debts.aging(),
    ]);
    expect(aging.buckets).toHaveLength(4);
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.debts.debtorsTitle });
    const debts = card(copy.debts.title);
    expect(debts).toHaveTextContent(formatUsd(summary.total_debt.usd));
    expect(debts).toHaveTextContent(copy.debts.total(summary.debtors_count));
    const first = aging.buckets[0];
    if (!first) throw new Error('no buckets');
    await within(debts).findByText(first.label);
    for (const bucket of aging.buckets) {
      const tile = within(debts).getByText(bucket.label).closest('li');
      expect(tile).toHaveTextContent(formatUsd(bucket.debt.usd));
      expect(tile).toHaveTextContent(copy.debts.invoices(bucket.invoices_count));
    }
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(debtors.items.length);
    const top = debtors.items[0];
    if (!top?.oldest_invoice_at) throw new Error('no debtors');
    expect(rows[0]).toHaveTextContent(top.customer.name);
    expect(rows[0]).toHaveTextContent(formatUsd(top.remaining.usd));
    expect(rows[0]).toHaveTextContent(daysText(daysSince(top.oldest_invoice_at, new Date())));
    expect(within(debts).getByRole('link', { name: copy.debts.all })).toHaveAttribute('href', '/debts');
  });

  it('draws the age bar only when the server sends every bucket share', async () => {
    signIn();
    const aging = await repos.debts.aging();
    const shares = ['60.00', '25.00', '10.00', '5.00'];
    server.use(
      http.get('*/reports/debt-aging', () =>
        ok({
          ...aging,
          buckets: aging.buckets.map((b, i) => ({ ...b, share_percent: shares[i] })),
        }),
      ),
    );
    renderOverview();
    const debts = await screen.findByRole('heading', { level: 2, name: copy.debts.title });
    const section = debts.closest('section');
    if (!section) throw new Error('no debts card');
    await within(section).findByText(aging.buckets[0]?.label ?? '');
    expect(section.querySelectorAll('svg[aria-hidden="true"] rect')).toHaveLength(4);
  });

  it('keeps the debts card when debt aging fails', async () => {
    signIn();
    server.use(http.get('*/reports/debt-aging', () => fail(500, 'server_error', 'خطأ')));
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.debts.debtorsTitle });
    expect(table).toBeInTheDocument();
    expect(card(copy.debts.title)).not.toHaveTextContent('خطأ');
  });

  it('says there are no debts when nobody owes anything', async () => {
    signIn();
    const summary = await repos.debts.summary();
    server.use(
      http.get('*/debts', () => ok({ summary: { ...summary, debtors_count: 0 }, debtors: { items: [] } })),
    );
    renderOverview();
    expect(await screen.findByText(copy.debts.empty)).toBeInTheDocument();
  });

  it('shows an error with retry when debtors fail', async () => {
    signIn();
    let fails = true;
    server.use(
      http.get('*/reports/debtors', () =>
        fails ? fail(500, 'server_error', 'تعذّر جلب المدينين.') : undefined,
      ),
    );
    renderOverview();
    expect(await screen.findByText('تعذّر جلب المدينين.')).toBeInTheDocument();
    fails = false;
    await userEvent
      .setup()
      .click(within(card(copy.debts.title)).getByRole('button', { name: ar.states.retry }));
    expect(await screen.findByRole('table', { name: copy.debts.debtorsTitle })).toBeInTheDocument();
  });
});

describe('OverviewPage – workers', () => {
  it('shows each worker with server invoices, sales, share and price edits', async () => {
    signIn();
    const month = thisMonth(new Date());
    const [sellers, edits] = await Promise.all([
      repos.reports.sellers(month),
      repos.reports.priceEdits(month),
    ]);
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.workers.title });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(sellers.length);
    await within(table).findByText(copy.workers.edits(edits[0]?.edited_lines ?? 0));
    sellers.forEach((s, i) => {
      expect(rows[i]).toHaveTextContent(s.seller_name);
      expect(rows[i]).toHaveTextContent(formatUsd(s.revenue.usd));
      expect(rows[i]).toHaveTextContent(formatSyp(s.revenue.syp));
      if (s.sales_share_percent) expect(rows[i]).toHaveTextContent(formatPercent(s.sales_share_percent));
      const edited = edits.find((e) => e.seller_id === s.seller_id)?.edited_lines ?? 0;
      expect(rows[i]).toHaveTextContent(copy.workers.edits(edited));
    });
  });

  it('joins price edits by seller id and counts a missing seller as no edits', async () => {
    signIn();
    const sellers = await repos.reports.sellers(thisMonth(new Date()));
    const [first, second] = sellers;
    if (!first || !second) throw new Error('need two sellers');
    server.use(
      http.get('*/reports/price-edits', () =>
        ok([
          {
            seller_id: second.seller_id,
            seller_name: second.seller_name,
            invoices_count: 3,
            edited_lines: 12,
            increased_lines: 5,
            decreased_lines: 7,
            increase: { usd: 2.1, syp: 300 },
            decrease: { usd: 4, syp: 520 },
            net: { usd: -1.9, syp: -220 },
          },
        ]),
      ),
    );
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.workers.title });
    const rows = within(table).getAllByRole('row').slice(1);
    const secondRow = rows[1];
    if (!secondRow) throw new Error('no second row');
    await within(secondRow).findByText(copy.workers.edits(12));
    expect(rows[0]).toHaveTextContent(copy.workers.edits(0));
  });

  it('shows a dash for price edits when that report fails', async () => {
    signIn();
    server.use(http.get('*/reports/price-edits', () => fail(500, 'server_error', 'خطأ')));
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.workers.title });
    await waitFor(() => {
      const cells = within(table)
        .getAllByRole('row')
        .slice(1)
        .map((r) => r.lastElementChild);
      expect(cells.every((c) => c?.textContent === '—')).toBe(true);
    });
  });

  it('shows an empty state when nobody sold this month', async () => {
    signIn();
    server.use(http.get('*/reports/sellers', () => ok([])));
    renderOverview();
    expect(await screen.findByText(copy.workers.empty)).toBeInTheDocument();
  });

  it('counts price edits in plain Arabic', () => {
    expect([0, 1, 2, 6, 21].map(copy.workers.edits)).toEqual([
      'لا شيء',
      'مرة واحدة',
      'مرتان',
      '6 مرات',
      '21 مرة',
    ]);
  });
});

describe('OverviewPage – rate history', () => {
  beforeEach(() => {
    capabilities.rateChange = true;
  });

  it('shows the current rate, the server change and the latest changes', async () => {
    signIn();
    renderOverview();
    const latest = await screen.findByRole('list', { name: copy.rateHistory.latest });
    const items = within(latest).getAllByRole('listitem');
    const rates = exchangeRatesDb.list();
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]).toHaveTextContent(formatRate(toDecimal(rates[0]?.usd_to_syp ?? '0')));
    expect(items[0]).toHaveTextContent(copy.rateHistory.setBy(rates[0]?.set_by.name ?? ''));
    const history = card(copy.rateHistory.title);
    expect(history).toHaveTextContent(formatSyp(toDecimal(rates[0]?.usd_to_syp ?? '0')));
    await waitFor(() => {
      expect(history).toHaveTextContent(/\+[\d,]+ خلال 30 يوماً/);
    });
  });

  it('pages through the history until it reaches a rate older than 30 days (BF-08)', async () => {
    signIn();
    const pages: string[] = [];
    server.use(
      http.get('*/exchange-rates', ({ request }) => {
        pages.push(new URL(request.url).searchParams.get('page') ?? '');
      }),
    );
    const since = new Date(Date.now() - 30 * 86_400_000);
    const history = await repos.exchangeRates.history(since);
    expect(pages).toEqual(['1']);
    expect(history.length).toBeGreaterThan(0);
  });

  it('stops after 3 pages even if no rate is old enough', async () => {
    signIn();
    const pages: string[] = [];
    server.use(
      http.get('*/exchange-rates', ({ request }) => {
        const page = new URL(request.url).searchParams.get('page') ?? '1';
        pages.push(page);
        return ok({
          items: [
            {
              id: Number.parseInt(page, 10),
              usd_to_syp: 13000,
              set_by: null,
              created_at: new Date().toISOString(),
            },
          ],
          pagination: { current_page: Number.parseInt(page, 10), last_page: 9 },
        });
      }),
    );
    const history = await repos.exchangeRates.history(new Date(Date.now() - 30 * 86_400_000));
    expect(pages).toEqual(['1', '2', '3']);
    expect(history).toHaveLength(3);
  });

  it('shows an error with retry when the history fails', async () => {
    signIn();
    server.use(http.get('*/exchange-rates', () => fail(500, 'server_error', 'تعذّر جلب سجل سعر الدولار.')));
    renderOverview();
    expect(await screen.findByText('تعذّر جلب سجل سعر الدولار.')).toBeInTheDocument();
  });
});
