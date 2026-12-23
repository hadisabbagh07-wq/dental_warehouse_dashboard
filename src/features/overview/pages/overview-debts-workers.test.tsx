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
  beforeEach(() => {
    capabilities.debtAging = true;
  });

  it('shows the server total, aging buckets and the biggest debtors', async () => {
    signIn();
    const [summary, debtors] = await Promise.all([repos.debts.summary(), repos.debts.topDebtors(4)]);
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.debts.debtorsTitle });
    const debts = card(copy.debts.title);
    expect(debts).toHaveTextContent(formatUsd(summary.total_debt.usd));
    expect(debts).toHaveTextContent(copy.debts.total(summary.debtors_count));
    for (const bucket of summary.aging ?? []) {
      expect(debts).toHaveTextContent(copy.debts.buckets[bucket.bucket]);
      expect(debts).toHaveTextContent(formatUsd(bucket.amount.usd));
    }
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(debtors.items.length);
    const first = debtors.items[0];
    if (!first?.oldest_invoice_at) throw new Error('no debtors');
    expect(rows[0]).toHaveTextContent(first.customer.name);
    expect(rows[0]).toHaveTextContent(formatUsd(first.remaining.usd));
    expect(rows[0]).toHaveTextContent(daysText(daysSince(first.oldest_invoice_at, new Date())));
    expect(within(debts).getByRole('link', { name: copy.debts.all })).toHaveAttribute('href', '/debts');
  });

  it('works without the fake-only aging field (real API today)', async () => {
    signIn();
    const summary = await repos.debts.summary();
    const realSummary: Partial<typeof summary> = { ...summary };
    delete realSummary.aging;
    server.use(
      http.get('*/debts', () =>
        ok({ summary: realSummary, debtors: { items: [], pagination: { total: 0 } } }),
      ),
      http.get('*/reports/debtors', () =>
        ok({
          items: [
            {
              customer: { id: 1, name: 'عيادة النور', shop_name: null, phone: '0933' },
              open_invoices: 1,
              remaining: { usd: 195, syp: 2535000 },
              oldest_invoice_at: '2026-12-07 12:30:00',
            },
          ],
          pagination: { total: 1 },
        }),
      ),
    );
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.debts.debtorsTitle });
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('عيادة النور');
    expect(card(copy.debts.title)).not.toHaveTextContent(copy.debts.buckets.lt30);
  });

  it('says there are no debts when nobody owes anything', async () => {
    signIn();
    const summary = await repos.debts.summary();
    server.use(
      http.get('*/debts', () =>
        ok({ summary: { ...summary, debtors_count: 0, aging: [] }, debtors: { items: [] } }),
      ),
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
  beforeEach(() => {
    capabilities.sellerShareAndEdits = true;
  });

  it('shows each worker with server invoices, sales, share and price edits', async () => {
    signIn();
    const sellers = await repos.reports.sellers(thisMonth(new Date()));
    renderOverview();
    const table = await screen.findByRole('table', { name: copy.workers.title });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(sellers.length);
    sellers.forEach((s, i) => {
      expect(rows[i]).toHaveTextContent(s.seller_name);
      expect(rows[i]).toHaveTextContent(formatUsd(s.revenue.usd));
      expect(rows[i]).toHaveTextContent(formatSyp(s.revenue.syp));
      if (s.share_percent) expect(rows[i]).toHaveTextContent(formatPercent(s.share_percent));
      if (s.price_edits_count !== undefined) {
        expect(rows[i]).toHaveTextContent(copy.workers.edits(s.price_edits_count));
      }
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
