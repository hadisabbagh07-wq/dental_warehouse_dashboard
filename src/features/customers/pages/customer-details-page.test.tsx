import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { customersDb } from '@/fake/db/customers';
import { authDb, fakeUsers } from '@/fake/db/users';
import { renderAuth } from '@/features/auth/test/render-auth';
import { customersCopy as copy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const tile = (label: string) => {
  const found = screen.getByText(label).parentElement;
  if (!found) throw new Error(`no tile ${label}`);
  return found;
};

describe('CustomerDetailsPage (Phase 6)', () => {
  beforeEach(() => {
    capabilities.customerType = true;
  });
  afterEach(() => {
    capabilities.customerType = false;
  });

  it('shows the details, the server’s balance with store credit, open invoices and payments', async () => {
    renderAsSuperAdmin('/customers/101');
    expect(await screen.findByRole('heading', { level: 1, name: 'د. ليلى حداد' })).toBeVisible();
    expect(screen.getByText('طبيب')).toBeVisible();
    expect(await screen.findByText(copy.details.netBalance)).toBeVisible();
    expect(tile(copy.details.netBalance)).toHaveTextContent('$48.00');
    expect(tile(copy.details.outstanding)).toHaveTextContent('$63.00');
    expect(tile(copy.details.credit)).toHaveTextContent('$15.00');
    const open = screen.getByRole('table', { name: copy.details.openInvoices(1) });
    expect(within(open).getByRole('link', { name: 'INV-202612-00012' })).toHaveAttribute(
      'href',
      '/invoices/12',
    );
    const payments = await screen.findByRole('table', { name: copy.details.payments });
    expect(within(payments).getAllByRole('row')).toHaveLength(2);
    expect(payments).toHaveTextContent('$97.00');
    expect(payments).toHaveTextContent('ريم (الريسبشن)');
  });

  it('marks an overdue open invoice', async () => {
    renderAsSuperAdmin('/customers/103');
    const open = await screen.findByRole('table', { name: copy.details.openInvoices(2) });
    const rows = within(open).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('INV-202610-00015');
    expect(rows[0]).toHaveTextContent(copy.details.overduePill);
    expect(rows[1]).not.toHaveTextContent(copy.details.overduePill);
  });

  it('deletes a customer without invoices and goes back to the list', async () => {
    const customer = customersDb.create(
      {
        name: 'زبون مؤقت',
        type: 'public',
        price_tier: 'second',
        shop_name: null,
        phone: '',
        address: null,
        notes: null,
      },
      '2026-12-20T09:00:00+00:00',
    );
    const user = userEvent.setup();
    renderAsSuperAdmin(`/customers/${String(customer.id)}`);
    await user.click(await screen.findByRole('button', { name: copy.details.remove }));
    const dialog = await screen.findByRole('dialog', { name: copy.remove.title('زبون مؤقت') });
    await user.click(within(dialog).getByRole('button', { name: copy.remove.confirm('زبون مؤقت') }));
    expect(await screen.findByRole('heading', { level: 1, name: copy.list.title })).toBeVisible();
    expect(customersDb.find(customer.id)).toBeNull();
  });

  it('says when the customer does not exist', async () => {
    renderAsSuperAdmin('/customers/9999');
    expect(await screen.findByRole('heading', { level: 1, name: copy.details.notFoundTitle })).toBeVisible();
    expect(screen.getByRole('link', { name: copy.details.back })).toHaveAttribute('href', '/customers');
  });
});
