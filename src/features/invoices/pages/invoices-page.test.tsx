import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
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
  it('lists every seller’s invoices newest first with server totals, payment and status', async () => {
    renderAsSuperAdmin('/invoices');
    const rows = within(await table())
      .getAllByRole('row')
      .slice(1);
    // 16 invoices: page 1 holds 15.
    expect(rows).toHaveLength(15);
    expect(rows[0]?.textContent).toBe(
      'INV-202612-0001415 كانون الأول 2026أحمد الخطيبسامر (وركر)$32.004,260 ل.سنهائيةغير مدفوعة',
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
      date_from: '2026-12-01',
      date_to: '2026-12-31',
    });
    // v14 names only: the old fake-only `from` / `to` are never sent.
    expect(params?.has('from')).toBe(false);
    expect(params?.has('to')).toBe(false);
    await waitFor(() => {
      expect(screen.getByText('صفحة 1 من 1 · 1 نتيجة')).toBeInTheDocument();
    });
    await user.type(screen.getByLabelText(copy.list.number), '999');
    expect(await screen.findByText(copy.list.noMatchTitle)).toBeVisible();
    await user.click(screen.getByRole('button', { name: copy.list.clearFilters }));
    expect(within(await table()).getAllByRole('row')).toHaveLength(16);
  });

  it('filters by invoice date range on the real API too (v14 date_from / date_to)', async () => {
    renderAsSuperAdmin('/invoices?from=2026-12-15&to=2026-12-15&payment=unpaid');
    const rows = within(await table())
      .getAllByRole('row')
      .slice(1);
    expect(screen.getByLabelText(copy.list.from)).toHaveValue('2026-12-15');
    expect(screen.getByLabelText(copy.list.payment)).toHaveValue('unpaid');
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row).toHaveTextContent('15 كانون الأول 2026');
      expect(row).toHaveTextContent('غير مدفوعة');
    }
  });

  it('filters partly paid invoices on their own (v14 payment_status=partial)', async () => {
    let query: URLSearchParams | undefined;
    server.use(
      http.get('*/invoices', ({ request }) => {
        query = new URL(request.url).searchParams;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices');
    await table();
    await user.selectOptions(screen.getByLabelText(copy.list.payment), copy.list.paymentPartial);
    await waitFor(() => {
      expect(query?.get('payment_status')).toBe('partial');
    });
    await waitFor(() => {
      const rows = within(screen.getByRole('table', { name: copy.list.tableCaption }))
        .getAllByRole('row')
        .slice(1);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toHaveTextContent('مدفوعة جزئياً');
    });
  });

  it('"كل الديون" asks for unpaid and partly paid final invoices in one list (v15 BF-46)', async () => {
    capabilities.allDebtsFilter = true;
    let query: URLSearchParams | undefined;
    server.use(
      http.get('*/invoices', ({ request }) => {
        query = new URL(request.url).searchParams;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices');
    await table();
    await user.selectOptions(screen.getByLabelText(copy.list.payment), copy.list.paymentDebt);
    await waitFor(() => {
      expect(query?.get('payment_status')).toBe('unpaid,partial');
    });
    // Drafts are unpaid too, so v15 wants status=final with it.
    expect(query?.get('status')).toBe('final');
    await waitFor(() => {
      const rows = within(screen.getByRole('table', { name: copy.list.tableCaption }))
        .getAllByRole('row')
        .slice(1);
      expect(rows.length).toBeGreaterThan(0);
      const labels = rows.map((row) => (row.textContent.includes('مدفوعة جزئياً') ? 'partial' : 'other'));
      expect(labels).toContain('partial');
      for (const row of rows) expect(row.textContent).toMatch(/غير مدفوعة|مدفوعة جزئياً/);
    });
    capabilities.allDebtsFilter = false;
  });

  it('hides "كل الديون" with the flag off and ignores it in the URL', async () => {
    capabilities.allDebtsFilter = false;
    let query = '';
    server.use(
      http.get('*/invoices', ({ request }) => {
        query = new URL(request.url).search;
        return undefined;
      }),
    );
    renderAsSuperAdmin('/invoices?payment=debt');
    await table();
    expect(screen.queryByRole('option', { name: copy.list.paymentDebt })).not.toBeInTheDocument();
    expect(query).not.toContain('payment_status');
  });

  it('ignores a malformed date or payment in the URL and sends nothing for it', async () => {
    let query = '';
    server.use(
      http.get('*/invoices', ({ request }) => {
        query = new URL(request.url).search;
        return undefined;
      }),
    );
    renderAsSuperAdmin('/invoices?from=15-12-2026&payment=overdue');
    await table();
    expect(query).not.toContain('date_from');
    expect(query).not.toContain('payment_status');
  });
});
