import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { apiHost } from '@/app/env';
import { SESSION_KEY } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { authDb } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { authCopy } from '../copy';
import { renderAuth } from '../test/render-auth';

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  if (email !== '') await user.type(screen.getByLabelText(authCopy.email), email);
  if (password !== '') await user.type(screen.getByLabelText(authCopy.password), password);
  await user.click(screen.getByRole('button', { name: authCopy.submit }));
  return user;
}

describe('LoginPage', () => {
  it('shows the blue SAHLI logo above the form, named for screen readers', async () => {
    renderAuth('/login');
    // Two marks: blue for the light theme, white (hidden by CSS) for the dark theme.
    const logos = await screen.findAllByRole('img', { name: authCopy.logoAlt });
    expect(authCopy.logoAlt).toBe('ساحلي');
    expect(logos.map((logo) => logo.getAttribute('src') ?? '')).toEqual([
      expect.stringContaining('%231D4ED8'),
      expect.stringContaining('%23FFFFFF'),
    ]);
    expect(logos[1]).toHaveClass('hidden', 'dark:block');
  });

  it('shows field errors on an empty submit, without calling the server', async () => {
    let calls = 0;
    server.events.on('request:start', () => {
      calls += 1;
    });
    renderAuth('/login');
    await fillAndSubmit('', '');
    expect(await screen.findByText(authCopy.emailRequired)).toBeInTheDocument();
    expect(screen.getByText(authCopy.passwordRequired)).toBeInTheDocument();
    expect(screen.getByLabelText(authCopy.email)).toHaveFocus();
    expect(calls).toBe(0);
    server.events.removeAllListeners();
  });

  it('rejects a malformed email before submitting', async () => {
    renderAuth('/login');
    await fillAndSubmit('not-an-email', 'x');
    expect(await screen.findByText(authCopy.emailInvalid)).toBeInTheDocument();
  });

  it('logs a super admin in, stores the token in sessionStorage only and opens the page', async () => {
    const { router } = renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'password');
    expect(await screen.findByText('الصفحة المحمية /')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(window.sessionStorage.getItem(SESSION_KEY)).toMatch(/^fake\|1\|/);
    // eslint-disable-next-line no-restricted-properties -- asserts that nothing is ever stored there
    expect(window.localStorage.length).toBe(0);
  });

  it('returns to the page the user asked for', async () => {
    renderAuth('/invoices');
    await screen.findByRole('heading', { name: authCopy.title });
    await fillAndSubmit('superadmin@example.com', 'password');
    expect(await screen.findByText('الصفحة المحمية /invoices')).toBeInTheDocument();
  });

  it('shows the server message on a wrong password', async () => {
    renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'wrong');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(authCopy.wrongCredentialsTitle);
    expect(alert).toHaveTextContent('بيانات الدخول غير صحيحة.');
    expect(transport.hasSession()).toBe(false);
  });

  it('shows the server message when the account was deactivated (403 account_disabled, v14)', async () => {
    const admin = authDb.findByEmail('superadmin@example.com');
    if (!admin) throw new Error('fixture');
    admin.is_active = false;
    renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'password');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(authCopy.accountDisabledTitle);
    expect(alert).toHaveTextContent('هذا الحساب موقوف، راجع المدير.');
    expect(transport.hasSession()).toBe(false);
  });

  it('shows the 429 message after too many attempts', async () => {
    for (let i = 0; i < 5; i += 1) authDb.failedAttempt();
    renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'password');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(authCopy.tooManyTitle);
    expect(alert).toHaveTextContent('طلبات كثيرة جداً، انتظر قليلاً ثم حاول مجدداً.');
  });

  it.each(['field@example.com', 'admin@example.com'])(
    'refuses %s: logs the token out on the server and stores nothing',
    async (email) => {
      const logouts: (string | null)[] = [];
      server.events.on('request:start', ({ request }) => {
        if (request.url.endsWith('/auth/logout')) logouts.push(request.headers.get('Authorization'));
      });
      renderAuth('/login');
      await fillAndSubmit(email, 'password');
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(authCopy.notSuperAdminTitle);
      expect(logouts).toHaveLength(1);
      expect(logouts[0]).toMatch(/^Bearer fake\|\d\|/);
      expect(transport.hasSession()).toBe(false);
      expect(window.sessionStorage.getItem(SESSION_KEY)).toBeNull();
      expect(screen.getByLabelText(authCopy.password)).toHaveValue('');
      server.events.removeAllListeners();
    },
  );

  it('puts server field errors next to their fields and other keys in the alert', async () => {
    server.use(
      http.post('*/auth/login', () =>
        fail(422, 'validation_failed', 'البيانات غير صالحة.', {
          email: ['هذا البريد غير مسجّل.'],
          device: ['الجهاز غير معروف.'],
        }),
      ),
    );
    renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'password');
    expect(await screen.findByText('هذا البريد غير مسجّل.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('الجهاز غير معروف.');
  });

  it('shows only field errors when the 422 is about the form fields', async () => {
    server.use(
      http.post('*/auth/login', () =>
        fail(422, 'validation_failed', 'البيانات غير صالحة.', { password: ['كلمة المرور قصيرة.'] }),
      ),
    );
    renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'password');
    expect(await screen.findByText('كلمة المرور قصيرة.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText(authCopy.password)).toHaveFocus();
  });

  it('says the server can’t be reached (down or CORS), naming it, and never retries the login', async () => {
    let calls = 0;
    server.use(
      http.post('*/auth/login', () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    renderAuth('/login');
    await fillAndSubmit('superadmin@example.com', 'password');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(ar.api.networkTitle);
    expect(alert).toHaveTextContent(ar.api.networkHelp(apiHost()));
    expect(alert).toHaveTextContent('CORS');
    expect(calls).toBe(1);
  });

  it('disables the submit button while the login is pending', async () => {
    renderAuth('/login');
    await fillAndSubmit('slow@example.com', 'password');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: authCopy.submit })).toBeDisabled();
    });
  });

  it('toggles the password visibility', async () => {
    renderAuth('/login');
    const user = userEvent.setup();
    const input = screen.getByLabelText(authCopy.password);
    expect(input).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: authCopy.showPassword }));
    expect(input).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: authCopy.hidePassword }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('sends a signed-in user from /login to the home page', async () => {
    transport.startSession(authDb.issueToken({ id: 1 } as never));
    renderAuth('/login');
    expect(await screen.findByText('الصفحة المحمية /')).toBeInTheDocument();
  });
});
