import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { ar } from '@/core/i18n/ar';
import { unitsDb } from '@/fake/db/units';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { unitsCopy as copy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

async function unitsTable() {
  return screen.findByRole('table', { name: copy.list.caption });
}

describe('Settings → الوحدات (proposed v15, fake-only)', () => {
  it('is hidden on the real API: no sidebar item and no route', async () => {
    renderAsSuperAdmin('/settings/units');
    await screen.findByRole('navigation');
    expect(screen.queryByRole('link', { name: ar.nav.settings })).not.toBeInTheDocument();
    expect(screen.queryByRole('table', { name: copy.list.caption })).not.toBeInTheDocument();
  });

  it('lists the units with their product counts and status', async () => {
    capabilities.units = true;
    renderAsSuperAdmin('/settings');
    expect(await screen.findByRole('link', { name: ar.nav.settings })).toBeInTheDocument();
    const table = await unitsTable();
    expect(within(table).getByRole('row', { name: /^علبة/ })).toHaveTextContent('علبة3نشطة');
    expect(within(table).getByRole('row', { name: /^ظرف/ })).toHaveTextContent('ظرف0غير نشطة');
  });

  it('adds a unit, trimming the name, and refuses a taken name under the field', async () => {
    capabilities.units = true;
    const user = userEvent.setup();
    renderAsSuperAdmin('/settings/units');
    await unitsTable();
    await user.click(screen.getByRole('button', { name: copy.list.add }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newTitle });
    await user.type(within(dialog).getByLabelText(copy.form.name), 'علبة');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(dialog).findByText('اسم الوحدة مستخدم من قبل.')).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText(copy.form.name));
    await user.type(within(dialog).getByLabelText(copy.form.name), '  كيس  ');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await within(await unitsTable()).findByRole('row', { name: /^كيس/ })).toBeInTheDocument();
    expect(unitsDb.all().some((u) => u.name === 'كيس')).toBe(true);
  });

  it('renames and deactivates a unit', async () => {
    capabilities.units = true;
    let patch: unknown;
    server.use(
      http.patch('*/units/:id', async ({ request }) => {
        patch = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/settings/units');
    await unitsTable();
    await user.click(screen.getByRole('button', { name: copy.list.deactivate('كرتونة') }));
    await waitFor(() => {
      expect(patch).toEqual({ is_active: false });
    });
    expect(await screen.findByRole('button', { name: copy.list.activate('كرتونة') })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: copy.list.rename('كرتونة') }));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText(copy.form.name);
    expect(name).toHaveValue('كرتونة');
    await user.clear(name);
    await user.type(name, 'صندوق');
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    await waitFor(() => {
      expect(patch).toEqual({ name: 'صندوق' });
    });
    expect(await within(await unitsTable()).findByRole('row', { name: /^صندوق/ })).toBeInTheDocument();
  });

  it('only deletes a unit that no product uses', async () => {
    capabilities.units = true;
    const user = userEvent.setup();
    renderAsSuperAdmin('/settings/units');
    await unitsTable();
    const used = screen.getByRole('button', { name: copy.list.remove('علبة') });
    expect(used).toHaveAttribute('aria-disabled', 'true');
    expect(used).toHaveAccessibleDescription(copy.list.removeBlocked);
    await user.click(screen.getByRole('button', { name: copy.list.remove('ظرف') }));
    const dialog = await screen.findByRole('dialog', { name: copy.remove.title('ظرف') });
    await user.click(within(dialog).getByRole('button', { name: copy.remove.confirm('ظرف') }));
    await waitFor(() => {
      expect(screen.queryByRole('row', { name: /^ظرف/ })).not.toBeInTheDocument();
    });
  });
});
