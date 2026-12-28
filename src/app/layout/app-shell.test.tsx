import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { ar } from '@/core/i18n/ar';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail, ok } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';

function signIn(): string {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  const token = authDb.issueToken(superAdmin);
  transport.startSession(token);
  return token;
}

const renderApp = (path = '/') => renderAuth(path, appRoutes());

describe('AppShell', () => {
  it('lists the pages in the approved order and marks the current one', async () => {
    signIn();
    renderApp('/invoices');
    const nav = await screen.findByRole('navigation', { name: ar.nav.label });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent.trim())).toEqual([
      ar.nav.overview,
      ar.nav.products,
      ar.nav.categories,
      ar.nav.stock,
      ar.nav.invoices,
      ar.nav.customers,
      expect.stringContaining(ar.nav.debts),
      ar.nav.reports,
      ar.nav.users,
      ar.nav.settings,
    ]);
    expect(within(nav).getByRole('link', { name: ar.nav.invoices })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: ar.nav.overview })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('heading', { level: 1, name: ar.nav.invoices })).toBeInTheDocument();
  });

  it('shows the overdue invoices count from GET /debts on the debts link', async () => {
    signIn();
    renderApp('/');
    const debts = await within(await screen.findByRole('navigation', { name: ar.nav.label })).findByRole(
      'link',
      {
        name: new RegExp(ar.nav.debts),
      },
    );
    await within(debts).findByText('3');
    expect(debts).toHaveAccessibleName(`${ar.nav.debts} ${ar.nav.overdueBadge('3')}`);
  });

  it('caps a large badge at 99+ and hides it at zero or on error', async () => {
    signIn();
    const summary = (overdue: number) => ({
      summary: {
        debtors_count: 1,
        open_invoices: 1,
        overdue_invoices: overdue,
        total_debt: { usd: 1, syp: 13000 },
        overdue_debt: { usd: 1, syp: 13000 },
      },
    });
    server.use(http.get('*/debts', () => ok(summary(250))));
    const first = renderApp('/');
    expect(await screen.findByText('99+')).toBeInTheDocument();
    first.unmount();

    server.use(http.get('*/debts', () => ok(summary(0))));
    const second = renderApp('/');
    await screen.findByRole('link', { name: ar.nav.debts });
    second.unmount();

    server.use(http.get('*/debts', () => fail(500, 'server_error', 'خطأ.')));
    renderApp('/');
    expect(await screen.findByRole('link', { name: ar.nav.debts })).toBeInTheDocument();
  });

  it('shows the signed-in user and logs out on the server, then goes to /login', async () => {
    const token = signIn();
    const { router } = renderApp('/');
    expect(await screen.findByText('المدير العام')).toBeInTheDocument();
    expect(screen.getByText('سوبر أدمن')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: ar.shell.logout }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login');
    });
    expect(transport.hasSession()).toBe(false);
    expect(authDb.userForToken(token)).toBeUndefined();
  });

  it('still logs out locally when the server cannot be reached', async () => {
    signIn();
    server.use(http.post('*/auth/logout', () => fail(503, 'unavailable', 'الخادم غير متاح.')));
    const { router } = renderApp('/');
    await userEvent.setup().click(await screen.findByRole('button', { name: ar.shell.logout }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login');
    });
    expect(transport.hasSession()).toBe(false);
  });

  it('has a route for every page and a not-found page', async () => {
    signIn();
    const { router } = renderApp('/reports');
    expect(await screen.findByRole('heading', { level: 1, name: ar.nav.reports })).toBeInTheDocument();
    await router.navigate('/no-such-page');
    expect(
      await screen.findByRole('heading', { level: 1, name: ar.shell.notFoundTitle }),
    ).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: ar.shell.backToOverview }));
    expect(await screen.findByRole('heading', { level: 1, name: ar.nav.overview })).toBeInTheDocument();
  });

  it('sets the document title from the page header', async () => {
    signIn();
    renderApp('/customers');
    await waitFor(() => {
      expect(document.title).toBe(`${ar.nav.customers} · ${ar.app.title}`);
    });
    expect(document.title).toBe('الزبائن · ساحلي');
  });

  it('shows the SAHLI logo and name in the sidebar', async () => {
    signIn();
    renderApp('/');
    const sidebar = (await screen.findByRole('navigation', { name: ar.nav.label })).closest('aside');
    if (!sidebar) throw new Error('no sidebar');
    expect(within(sidebar).getByRole('img', { name: 'ساحلي' })).toHaveAttribute(
      'src',
      // Vite inlines the small SVG as a data: URI (allowed by the CSP img-src).
      expect.stringContaining('%23FFFFFF'),
    );
    expect(within(sidebar).getByText('ساحلي', { selector: 'p' })).toBeInTheDocument();
  });
});
