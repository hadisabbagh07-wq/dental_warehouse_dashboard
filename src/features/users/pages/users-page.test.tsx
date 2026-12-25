import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { usersCopy as copy } from '../copy';

function renderAsSuperAdmin() {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth('/users', appRoutes());
}

const table = () => screen.findByRole('table', { name: copy.list.tableCaption });
const rowOf = (name: string) => {
  const row = screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr');
  if (!row) throw new Error(`no row for ${name}`);
  return row;
};

/** Records the JSON body of the next matching request, then lets the fake API answer. */
function capture(method: 'post' | 'put' | 'patch', path: string) {
  const seen: { body?: unknown } = {};
  server.use(
    http[method](path, async ({ request }) => {
      seen.body = await request.clone().json();
      return undefined;
    }),
  );
  return seen;
}

describe('UsersPage (Phase 7)', () => {
  it('lists users with role and status, and never offers to deactivate yourself', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin();
    const rows = within(await table())
      .getAllByRole('row')
      .slice(1);
    expect(rows).toHaveLength(4);
    expect(rows[1]?.textContent).toContain('admin@example.com');
    // The dashboard's own role names, not v12's role_label ("أدمن (ريسبشن)", "وركر (بائع)").
    expect(rows[1]?.textContent).toContain('أدمن');
    expect(rows[1]?.textContent).not.toContain('أدمن (ريسبشن)');
    expect(rows[2]?.textContent).toContain('عامل');
    expect(rows[2]?.textContent).not.toContain('وركر (بائع)');
    expect(rows[1]?.textContent).toContain(copy.list.active);
    const me = rowOf('المدير العام');
    expect(me).toHaveTextContent(copy.list.you);
    const self = within(me).getByRole('button', { name: copy.list.deactivate('المدير العام') });
    expect(self).toHaveAttribute('aria-disabled', 'true');
    expect(self).toHaveAccessibleDescription(copy.list.selfBlocked);
    await user.click(self);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Password reset is real since v14 (BF-20 done): offered on every row.
    expect(screen.getByRole('button', { name: copy.list.password('سامر (وركر)') })).toBeVisible();
  });

  it('adds a worker: checks the form, shows the server’s field errors, then saves', async () => {
    const seen = capture('post', '*/users');
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.add }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newTitle });
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(dialog).findByText(copy.form.nameRequired)).toBeVisible();
    expect(within(dialog).getByText(copy.form.emailInvalid)).toBeVisible();
    expect(within(dialog).getByText(copy.form.passwordShort)).toBeVisible();
    expect(seen.body).toBeUndefined();
    await user.type(within(dialog).getByLabelText(copy.form.name), 'باسل');
    await user.type(within(dialog).getByLabelText(copy.form.email), 'field@example.com');
    await user.type(within(dialog).getByLabelText(copy.form.phone), '0933 000 009');
    const password = within(dialog).getByLabelText(copy.form.password);
    await user.type(password, 'secret-123');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(within(dialog).getByRole('button', { name: copy.form.showPassword }));
    expect(password).toHaveAttribute('type', 'text');
    const hide = within(dialog).getByRole('button', { name: copy.form.hidePassword });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
    await user.click(hide);
    expect(password).toHaveAttribute('type', 'password');
    expect(within(dialog).getByLabelText(copy.form.role)).toHaveValue('worker');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(dialog).findByText('البريد الإلكتروني مستخدم من قبل.')).toBeVisible();
    await user.clear(within(dialog).getByLabelText(copy.form.email));
    await user.type(within(dialog).getByLabelText(copy.form.email), 'worker3@example.com');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(seen.body).toEqual({
      name: 'باسل',
      email: 'worker3@example.com',
      password: 'secret-123',
      phone: '0933000009',
      role: 'worker',
    });
    expect(await screen.findByRole('rowheader', { name: 'باسل' })).toBeVisible();
  });

  it('edits a user without a password and keeps their status', async () => {
    const seen = capture('put', '*/users/:id');
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.edit('سامر (وركر)') }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.editTitle('سامر (وركر)') });
    expect(within(dialog).queryByLabelText(copy.form.password)).toBeNull();
    await user.selectOptions(within(dialog).getByLabelText(copy.form.role), 'أدمن');
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(seen.body).toEqual({
      name: 'سامر (وركر)',
      email: 'field@example.com',
      phone: '0933000003',
      role: 'admin',
      is_active: true,
    });
    await waitFor(() => {
      expect(rowOf('سامر')).toHaveTextContent('أدمن');
    });
  });

  it('keeps the super admin’s own role out of the edit form', async () => {
    const seen = capture('put', '*/users/:id');
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.edit('المدير العام') }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.editTitle('المدير العام') });
    expect(within(dialog).queryByLabelText(copy.form.role)).toBeNull();
    expect(dialog).toHaveTextContent(copy.form.roleFixed);
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(seen.body).toMatchObject({ role: 'super_admin', is_active: true });
  });

  it('deactivates and reactivates an account with PATCH { is_active } (v14) after a confirmation that names it', async () => {
    const seen = capture('patch', '*/users/:id');
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.deactivate('لين (وركر)') }));
    const dialog = await screen.findByRole('dialog', { name: copy.active.deactivateTitle('لين (وركر)') });
    expect(dialog).toHaveTextContent(copy.active.deactivateBody);
    await user.click(within(dialog).getByRole('button', { name: copy.active.deactivate('لين (وركر)') }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(seen.body).toEqual({ is_active: false });
    await waitFor(() => {
      expect(rowOf('لين')).toHaveTextContent(copy.list.inactive);
    });
    await user.click(screen.getByRole('button', { name: copy.list.activate('لين (وركر)') }));
    const again = await screen.findByRole('dialog', { name: copy.active.activateTitle('لين (وركر)') });
    await user.click(within(again).getByRole('button', { name: copy.active.activate('لين (وركر)') }));
    await waitFor(() => {
      expect(rowOf('لين')).toHaveTextContent(copy.list.active);
    });
    expect(seen.body).toEqual({ is_active: true });
  });

  it('shows the server’s refusal of a deactivation and keeps the button off', async () => {
    const refusal = 'لا يمكنك تغيير دورك أو إيقاف حسابك بنفسك.';
    server.use(
      http.patch('*/users/:id', () =>
        HttpResponse.json(
          {
            success: false,
            code: 422,
            message: refusal,
            data: { error_code: 'cannot_change_own_account', errors: { user: [refusal] } },
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.deactivate('لين (وركر)') }));
    const dialog = await screen.findByRole('dialog', { name: copy.active.deactivateTitle('لين (وركر)') });
    const confirm = within(dialog).getByRole('button', { name: copy.active.deactivate('لين (وركر)') });
    await user.click(confirm);
    expect(await within(dialog).findByText(refusal)).toBeVisible();
    expect(confirm).toBeDisabled();
  });

  it('sets a new password with PUT (v14) and refuses a short one before sending', async () => {
    const seen = capture('put', '*/users/:id/password');
    const user = userEvent.setup();
    renderAsSuperAdmin();
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.password('سامر (وركر)') }));
    const dialog = await screen.findByRole('dialog', { name: copy.password.title('سامر (وركر)') });
    const field = within(dialog).getByLabelText(copy.password.field);
    await user.click(within(dialog).getByRole('button', { name: copy.form.showPassword }));
    expect(field).toHaveAttribute('type', 'text');
    await user.type(field, 'short');
    await user.click(within(dialog).getByRole('button', { name: copy.password.confirm }));
    expect(await within(dialog).findByText(copy.form.passwordShort)).toBeVisible();
    expect(seen.body).toBeUndefined();
    await user.clear(field);
    await user.type(field, 'new-secret-1');
    await user.click(within(dialog).getByRole('button', { name: copy.password.confirm }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(seen.body).toEqual({ password: 'new-secret-1' });
    expect(await screen.findByText('تم تغيير كلمة المرور، ولازم يسجّل دخول من جديد.')).toBeVisible();
  });
});
