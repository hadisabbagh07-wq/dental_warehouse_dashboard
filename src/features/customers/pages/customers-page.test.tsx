import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { customersDb } from '@/fake/db/customers';
import { fail } from '@/fake/handlers/envelope';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { customersCopy as copy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const table = () => screen.findByRole('table', { name: copy.list.tableCaption });
const rows = async () =>
  within(await table())
    .getAllByRole('row')
    .slice(1);

describe('CustomersPage (Phase 6)', () => {
  // Tests run against the fake API, where customer type ([10]) and debt (BF-37) exist.
  beforeEach(() => {
    capabilities.customerType = true;
    capabilities.customerDebt = true;
  });
  afterEach(() => {
    capabilities.customerType = false;
    capabilities.customerDebt = false;
  });

  it('lists customers newest first with type, phone and the server’s debt', async () => {
    renderAsSuperAdmin('/customers');
    const list = await rows();
    expect(list).toHaveLength(8);
    expect(list[0]?.textContent).toBe('صيدلية الشامصيدلية الشام المركزيةصيدلي0944000111$48.00624,000 ل.س');
    expect(list[1]?.textContent).toContain(copy.list.noDebt);
    expect(screen.getByRole('link', { name: 'عيادة النور' })).toHaveAttribute('href', '/customers/103');
  });

  it('sends search, type and debt to the server and offers to clear an empty result', async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get('*/customers', ({ request }) => {
        params = new URL(request.url).searchParams;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/customers');
    await table();
    await user.selectOptions(screen.getByLabelText(copy.list.type), copy.types.doctor);
    await user.selectOptions(screen.getByLabelText(copy.list.debt), copy.list.debtWith);
    await user.type(screen.getByLabelText(copy.list.search), 'النور');
    await waitFor(() => {
      expect(params?.get('search')).toBe('النور');
    });
    expect(Object.fromEntries(params ?? [])).toMatchObject({ type: 'doctor', has_debt: '1' });
    await waitFor(async () => {
      expect(await rows()).toHaveLength(1);
    });
    await user.type(screen.getByLabelText(copy.list.search), 'xyz');
    expect(await screen.findByText(copy.list.noMatchTitle)).toBeVisible();
    await user.click(screen.getByRole('button', { name: copy.list.clearFilters }));
    expect(await rows()).toHaveLength(8);
  });

  it('hides type and debt on the real API and never sends them ([10], BF-37)', async () => {
    capabilities.customerType = false;
    capabilities.customerDebt = false;
    let query = '';
    let body: unknown;
    server.use(
      http.get('*/customers', ({ request }) => {
        query = new URL(request.url).search;
        return undefined;
      }),
      http.post('*/customers', async ({ request }) => {
        body = await request.json();
        return fail(422, 'validation_failed', 'stop');
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/customers?type=doctor&debt=with');
    await table();
    expect(screen.queryByLabelText(copy.list.type)).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: copy.list.owes })).not.toBeInTheDocument();
    expect(query).not.toContain('type');
    expect(query).not.toContain('has_debt');
    await user.click(screen.getByRole('button', { name: copy.list.add }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newTitle });
    expect(within(dialog).queryByLabelText(copy.form.type)).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(copy.form.name), 'زبون');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    await waitFor(() => {
      expect(body).toEqual({ name: 'زبون', shop_name: null, phone: '', address: null, notes: null });
    });
  });

  it('adds a customer, maps server field errors, then opens the new customer’s page', async () => {
    let calls = 0;
    server.use(
      http.post('*/customers', () => {
        calls += 1;
        return calls === 1
          ? fail(422, 'validation_failed', 'رقم الهاتف مستخدم.', { phone: ['رقم الهاتف مستخدم.'] })
          : undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/customers');
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.add }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newTitle });
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(dialog).findByText(copy.form.nameRequired)).toBeVisible();
    await user.type(within(dialog).getByLabelText(copy.form.name), 'د. سامي');
    await user.selectOptions(within(dialog).getByLabelText(copy.form.type), copy.types.student);
    await user.type(within(dialog).getByLabelText(new RegExp(copy.form.phone)), '٠٩١١ ٠٠٠ ٠٠٠');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(dialog).findByText('رقم الهاتف مستخدم.')).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await screen.findByRole('heading', { level: 1, name: 'د. سامي' })).toBeVisible();
    const created = customersDb.all()[0];
    expect(created).toMatchObject({ name: 'د. سامي', type: 'student', phone: '0911000000' });
  });

  it('edits a customer from the table', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/customers');
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.edit('رنا العلي') }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.editTitle('رنا العلي') });
    expect(within(dialog).getByLabelText(copy.form.type)).toHaveValue('public');
    await user.type(within(dialog).getByLabelText(new RegExp(copy.form.address)), 'دمشق');
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(customersDb.find(110)?.address).toBe('دمشق');
  });

  it('shows the server’s refusal to delete a customer with invoices and keeps only "تراجع"', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/customers');
    await table();
    await user.click(screen.getByRole('button', { name: copy.list.remove('عيادة النور') }));
    const dialog = await screen.findByRole('dialog', { name: copy.remove.title('عيادة النور') });
    await user.click(within(dialog).getByRole('button', { name: copy.remove.confirm('عيادة النور') }));
    expect(await within(dialog).findByText('لا يمكن حذف زبون له فواتير (2).')).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: copy.remove.confirm('عيادة النور') })).toBeNull();
    expect(within(dialog).getByRole('button', { name: copy.remove.keep })).toBeEnabled();
  });
});
