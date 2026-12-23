import { screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { ar } from '@/core/i18n/ar';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { overviewCopy as copy } from '../copy';

function signIn() {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
}

/** Records every request path + query the overview sends. */
function watchRequests() {
  const seen: URL[] = [];
  server.events.on('request:start', ({ request }) => {
    seen.push(new URL(request.url));
  });
  return seen;
}

// Unit tests run with every fake-only capability off, as on the real API today.
describe('OverviewPage on the real API today (fake-only features off)', () => {
  it('never calls a fake-only endpoint, asks for days only, and says what is not available yet', async () => {
    const seen = watchRequests();
    signIn();
    renderAuth('/', appRoutes());

    // "منتجات راكدة" (BF-21): a short note, no request.
    const stagnant = (await screen.findByRole('heading', { name: copy.products.stagnantTitle })).closest(
      'section',
    );
    if (!stagnant) throw new Error('no stagnant card');
    expect(within(stagnant).getByText(ar.unavailable)).toBeInTheDocument();

    // Sales chart: no day/week/month toggle (BF-07); the series is asked per day.
    expect(screen.queryByRole('group', { name: copy.chart.groupLabel })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(seen.some((u) => u.pathname.endsWith('/reports/sales-series'))).toBe(true);
    });
    const series = seen.filter((u) => u.pathname.endsWith('/reports/sales-series'));
    expect(series.every((u) => u.searchParams.get('group') === 'day')).toBe(true);

    // Workers: no share (BF-05) or price-edits (BF-06) columns.
    const workers = await screen.findByRole('table', { name: copy.workers.title });
    expect(within(workers).queryByRole('columnheader', { name: copy.workers.share })).not.toBeInTheDocument();
    expect(
      within(workers).queryByRole('columnheader', { name: copy.workers.priceEdits }),
    ).not.toBeInTheDocument();

    // Debts: no aging buckets (BF-22), even if the server sent them.
    await screen.findByRole('table', { name: copy.debts.debtorsTitle });
    expect(screen.queryByText(copy.debts.buckets.lt30)).not.toBeInTheDocument();

    // Rate change over 30 days (BF-09): not shown.
    expect(screen.queryByText(/خلال 30 يوماً/)).not.toBeInTheDocument();

    expect(seen.some((u) => u.pathname.endsWith('/reports/stagnant-products'))).toBe(false);
    server.events.removeAllListeners();
  });

  it('a page whose request gets no answer says the server can’t be reached, with "إعادة المحاولة"', async () => {
    server.use(http.get('*/reports/sellers', () => Response.error()));
    signIn();
    renderAuth('/', appRoutes());
    const workers = (await screen.findByRole('heading', { name: copy.workers.title })).closest('section');
    if (!workers) throw new Error('no workers card');
    expect(await within(workers).findByText(ar.api.network, {}, { timeout: 8000 })).toBeInTheDocument();
    expect(within(workers).getByRole('button', { name: ar.states.retry })).toBeInTheDocument();
  }, 15000);
});
