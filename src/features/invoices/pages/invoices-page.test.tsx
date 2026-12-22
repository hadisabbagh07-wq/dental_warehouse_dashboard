import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { invoicesCopy as copy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const table = () => screen.findByRole('table', { name: copy.list.tableCaption });

describe('InvoicesPage (Phase 5)', () => {
  // Tests run against the fake API, where date range and payment status exist (BF-04).
  beforeEach(() => {
    capabilities.invoiceDateAndPaymentFilters = true;
  });
  afterEach(() => {
    capabilities.invoiceDateAndPaymentFilters = false;
  });

  it('lists every seller’s invoices newest first with server totals, payment and status', async () => {
    renderAsSuperAdmin('/invoices');
    const rows = within(await table())
      .getAllByRole('row')
      .slice(1);
    // 16 invoices: page 1 holds 15.
    expect(rows).toHaveLength(15);
    expect(rows[0]?.textContent).toBe(
      'INV-202612-0001415 كانون الأول 2026أحمد الخطيبسامر (وركر)$32.00416,000 ل.سنهائيةغير مدفوعة',
    );
    expect(rows[6]?.textContent).toContain('ملغاة');
    expect(rows[6]?.textContent).not.toContain('غير مدفوعة');
    // replaced (balance moved to INV-…07): no payment badge either.
    expect(rows[8]?.textContent).toContain('مستبدلة بفاتورة جديدة');
    expect(rows[8]?.textContent).not.toContain('غير مدفوعة');
    expect(rows[13]?.textContent).toContain('متأخرة');
    // partial (a debt paid in part) shows "مدفوعة جزئياً" and the server's own summary.
    expect(rows[9]?.textContent).toContain('دفع 50 من 107.50 $');
    expect(rows[9]?.textContent).toContain('مدفوعة جزئياً');
    expect(screen.getByRole('link', { name: 'INV-202612-00014' })).toHaveAttribute('href', '/invoices/14');
  });

  it('sends number, customer, seller, status, date range and payment status to the server', async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get('*/invoices', ({ request }) => {
        params = new URL(request.url).searchParams;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices?from=2026-12-01&to=2026-12-31');
    await table();
    await user.selectOptions(await screen.findByLabelText(copy.list.seller), 'لين (وركر)');
    await user.selectOptions(screen.getByLabelText(copy.list.status), copy.list.statusFinal);
    await user.selectOptions(screen.getByLabelText(copy.list.payment), copy.list.paymentPaid);
    await user.type(screen.getByLabelText(copy.list.customer), 'الشفاء');
    await waitFor(() => {
      expect(params?.get('customer_name')).toBe('الشفاء');
    });
    expect(Object.fromEntries(params ?? [])).toMatchObject({
      seller_id: '4',
      status: 'final',
      payment_status: 'paid',
      from: '2026-12-01',
      to: '2026-12-31',
    });
    await waitFor(() => {
      expect(screen.getByText('صفحة 1 من 1 · 1 نتيجة')).toBeInTheDocument();
    });
    await user.type(screen.getByLabelText(copy.list.number), '999');
    expect(await screen.findByText(copy.list.noMatchTitle)).toBeVisible();
    await user.click(screen.getByRole('button', { name: copy.list.clearFilters }));
    expect(within(await table()).getAllByRole('row')).toHaveLength(16);
  });

  it('hides the date range and payment status on the real API and never sends them (BF-04)', async () => {
    capabilities.invoiceDateAndPaymentFilters = false;
    let query = '';
    server.use(
      http.get('*/invoices', ({ request }) => {
        query = new URL(request.url).search;
        return undefined;
      }),
    );
    renderAsSuperAdmin('/invoices?from=2026-12-01&payment=paid');
    await table();
    expect(screen.queryByLabelText(copy.list.payment)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(copy.list.from)).not.toBeInTheDocument();
    expect(query).not.toContain('from');
    expect(query).not.toContain('payment_status');
  });
});
