import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { apiHost } from '@/app/env';
import { ar } from '@/core/i18n/ar';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail, ok } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { authCopy } from '../copy';
import { renderAuth } from '../test/render-auth';

function signInAs(email: string): string {
  const user = fakeUsers.find((u) => u.email === email);
  if (!user) throw new Error(email);
  const token = authDb.issueToken(user);
  transport.startSession(token);
  return token;
}

describe('AuthGate', () => {
  it('sends a visitor without a session to /login', async () => {
    const { router } = renderAuth('/reports');
    expect(await screen.findByRole('heading', { name: authCopy.title })).toBeInTheDocument();
    expect(router.state.location.state).toEqual({ from: '/reports' });
  });

  it('restores a super admin session with GET /auth/me, showing a loading status first', async () => {
    signInAs('superadmin@example.com');
    renderAuth('/');
    expect(screen.getByRole('status')).toHaveTextContent(authCopy.restoring);
    expect(await screen.findByText('الصفحة المحمية /')).toBeInTheDocument();
  });

  it('logs out a restored worker session and shows the super-admin-only message', async () => {
    const token = signInAs('field@example.com');
    const { router } = renderAuth('/');
    expect(await screen.findByText(authCopy.notSuperAdminTitle)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(transport.hasSession()).toBe(false);
    expect(authDb.userForToken(token)).toBeUndefined();
  });

  it('on 401 clears the session and shows the expired notice on /login', async () => {
    transport.startSession('fake|1|revoked');
    authDb.revoke('fake|1|revoked');
    const { router } = renderAuth('/');
    expect(await screen.findByText(authCopy.sessionExpired)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(transport.hasSession()).toBe(false);
  });

  it('on 403 account_disabled (v14) clears the session and says the account was stopped', async () => {
    signInAs('superadmin@example.com');
    server.use(http.get('*/auth/me', () => fail(403, 'account_disabled', 'هذا الحساب موقوف، راجع المدير.')));
    const { router } = renderAuth('/');
    expect(await screen.findByText(authCopy.accountDisabled)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(transport.hasSession()).toBe(false);
  });

  it('shows an error with retry when /auth/me fails after GET retries, then recovers', async () => {
    signInAs('superadmin@example.com');
    let calls = 0;
    server.use(
      http.get('*/auth/me', () => {
        calls += 1;
        return calls <= 3 ? fail(503, 'unavailable', 'الخادم غير متاح حالياً.') : undefined;
      }),
    );
    renderAuth('/');
    expect(await screen.findByText('الخادم غير متاح حالياً.')).toBeInTheDocument();
    expect(calls).toBe(3);
    await userEvent.setup().click(screen.getByRole('button', { name: ar.states.retry }));
    expect(await screen.findByText('الصفحة المحمية /')).toBeInTheDocument();
    expect(transport.hasSession()).toBe(true);
  });

  it('shows the offline banner on a network error', async () => {
    signInAs('superadmin@example.com');
    server.use(http.get('*/auth/me', () => HttpResponse.error()));
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    try {
      window.dispatchEvent(new Event('offline'));
      renderAuth('/');
      expect(await screen.findByText(ar.api.networkTitle)).toBeInTheDocument();
      expect(screen.getByText(ar.api.networkHelp(apiHost()))).toBeInTheDocument();
      expect(screen.getByText(ar.states.offline)).toBeInTheDocument();
    } finally {
      Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    }
  });

  it('rejects a user whose role is unknown', async () => {
    signInAs('superadmin@example.com');
    server.use(http.get('*/auth/me', () => ok({ ...fakeUsers[0], role: 'owner' })));
    renderAuth('/');
    await waitFor(() => {
      expect(screen.getByText(authCopy.notSuperAdminTitle)).toBeInTheDocument();
    });
  });
});
