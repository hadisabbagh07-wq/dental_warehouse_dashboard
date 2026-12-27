import { screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { SIMULATE_REAL_API_KEY } from '@/app/capabilities';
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
  it('uses v14 stagnant products and grouping, and hides what is still fake-only', async () => {
    // Railway serves v14: the fake leaves out v15 fields (share_percent, change_30d).
    sessionStorage.setItem(SIMULATE_REAL_API_KEY, '1');
    const seen = watchRequests();
    signIn();
    renderAuth('/', appRoutes());

    // "منتجات راكدة" (v14, BF-21 done): asked with days and per_page, listed from the server.
    const stagnant = (await screen.findByRole('heading', { name: copy.products.stagnantTitle })).closest(
      'section',
    );
    if (!stagnant) throw new Error('no stagnant card');
    expect(
      await within(stagnant).findByRole('list', { name: copy.products.stagnantTitle }),
    ).toBeInTheDocument();
    const asked = seen.find((u) => u.pathname.endsWith('/reports/stagnant-products'));
    expect(asked?.searchParams.get('days')).toBe('60');
    expect(asked?.searchParams.get('per_page')).toBe('4');

    // Sales chart: v14 groups by week (BF-07 done), the default.
    expect(screen.getByRole('group', { name: copy.chart.groupLabel })).toBeInTheDocument();
    await waitFor(() => {
      expect(seen.some((u) => u.pathname.endsWith('/reports/sales-series'))).toBe(true);
    });
    const series = seen.filter((u) => u.pathname.endsWith('/reports/sales-series'));
    expect(series.every((u) => u.searchParams.get('group') === 'week')).toBe(true);

    // Workers: v14 share and price edits are real columns now.
    const workers = await screen.findByRole('table', { name: copy.workers.title });
    expect(within(workers).getByRole('columnheader', { name: copy.workers.share })).toBeInTheDocument();
    expect(within(workers).getByRole('columnheader', { name: copy.workers.priceEdits })).toBeInTheDocument();

    // Rate change over 30 days (v15 change_30d): not sent by v14, so not shown.
    expect(screen.queryByText(/خلال 30 يوماً/)).not.toBeInTheDocument();
    server.events.removeAllListeners();
    sessionStorage.removeItem(SIMULATE_REAL_API_KEY);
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
