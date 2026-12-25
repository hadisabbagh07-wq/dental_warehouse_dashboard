import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { repos } from '@/app/repos';
import { appRoutes } from '@/app/routes';
import { formatUsd } from '@/core/money';
import { fail } from '@/fake/handlers/envelope';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { debtsCopy as copy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const rowsOf = (table: HTMLElement) => within(table).getAllByRole('row').slice(1);

const rowWith = (number: string) => {
  const row = screen.getByText(number).closest('tr');
  if (!row) throw new Error(`no row for ${number}`);
  return row;
};

describe('DebtsPage (Phase 6)', () => {
  it('shows the server’s totals, age buckets and the biggest debtors first', async () => {
    renderAsSuperAdmin('/debts');
    const summary = await screen.findByRole('region', { name: copy.summary.label });
    expect(summary).toHaveTextContent('$909.00');
    expect(summary).toHaveTextContent('$450.00');
    expect(summary).toHaveTextContent(copy.summary.overdueInvoices(3));
    const aging = await repos.debts.aging();
    expect(aging.buckets.map((b) => b.bucket)).toEqual(['0_30', '31_60', '61_90', 'over_90']);
    await screen.findByText(aging.buckets[0]?.label ?? '');
    for (const bucket of aging.buckets) {
      const tile = screen.getByText(bucket.label).closest('li');
      expect(tile).toHaveTextContent(formatUsd(bucket.debt.usd));
      expect(tile).toHaveTextContent(copy.summary.invoices(bucket.invoices_count));
    }
    const debtors = rowsOf(await screen.findByRole('table', { name: copy.debtors.caption }));
    expect(debtors).toHaveLength(7);
    expect(debtors[0]).toHaveTextContent('عيادة النور');
    expect(debtors[0]).toHaveTextContent('$409.00');
    // Oldest invoice 2 Oct 2026; the unit tests' clock is the real one, so only the date is checked.
    expect(debtors[0]).toHaveTextContent('2 تشرين الأول 2026');
    const first = debtors[0];
    if (!first) throw new Error('no debtors');
    expect(within(first).getByRole('link', { name: 'عيادة النور' })).toHaveAttribute(
      'href',
      '/customers/103',
    );
  });

  it('records part of a debt: the amount starts at the remaining and can be edited', async () => {
    let body: unknown;
    server.use(
      http.post('*/invoices/:id/payments', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/debts/invoices');
    const table = await screen.findByRole('table', { name: copy.invoices.caption });
    expect(rowsOf(table)).toHaveLength(8);
    await user.click(screen.getByRole('button', { name: copy.invoices.pay('INV-202612-00009') }));
    const dialog = await screen.findByRole('dialog', { name: copy.pay.title('INV-202612-00009') });
    expect(dialog).toHaveTextContent(copy.pay.body('عيادة النور'));
    expect(dialog).not.toHaveTextContent('لا توجد دفعات جزئية');
    const amount = within(dialog).getByLabelText(copy.pay.amount(copy.pay.usd));
    expect(amount).toHaveValue('223');
    await user.clear(amount);
    await user.type(amount, '100');
    await user.selectOptions(within(dialog).getByLabelText(copy.pay.method), 'تحويل بنكي');
    await user.click(within(dialog).getByRole('button', { name: copy.pay.confirm('INV-202612-00009') }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(body).toEqual({ amount: '100', currency: 'usd', method: 'bank_transfer' });
    // Still a debt, with the server's new remaining and "مدفوعة جزئياً".
    await waitFor(() => {
      expect(rowWith('INV-202612-00009')).toHaveTextContent('$123.00');
    });
    expect(rowWith('INV-202612-00009')).toHaveTextContent(copy.invoices.partial);
    expect(rowsOf(screen.getByRole('table', { name: copy.invoices.caption }))).toHaveLength(8);
  });

  it('pays the whole remaining with "كامل المتبقي", in SYP as the server sent it', async () => {
    let body: unknown;
    server.use(
      http.post('*/invoices/:id/payments', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/debts/invoices');
    await user.click(await screen.findByRole('button', { name: copy.invoices.pay('INV-202612-00009') }));
    const dialog = await screen.findByRole('dialog', { name: copy.pay.title('INV-202612-00009') });
    await user.click(within(dialog).getByRole('button', { name: copy.pay.syp }));
    const amount = within(dialog).getByLabelText(copy.pay.amount(copy.pay.syp));
    expect(amount).toHaveValue('29660');
    await user.clear(amount);
    await user.type(amount, '0');
    await user.click(within(dialog).getByRole('button', { name: copy.pay.confirm('INV-202612-00009') }));
    expect(await within(dialog).findByText(copy.pay.amountInvalid)).toBeVisible();
    expect(body).toBeUndefined();
    await user.click(within(dialog).getByRole('button', { name: copy.pay.fill }));
    expect(amount).toHaveValue('29660');
    await user.click(within(dialog).getByRole('button', { name: copy.pay.confirm('INV-202612-00009') }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(body).toEqual({ amount: '29660', currency: 'syp', method: 'cash' });
    await waitFor(() => {
      expect(rowsOf(screen.getByRole('table', { name: copy.invoices.caption }))).toHaveLength(7);
    });
    expect(await screen.findByRole('region', { name: copy.summary.label })).toHaveTextContent('$686.00');
  });

  it('shows the server’s message under the amount when it is more than the remaining', async () => {
    let calls = 0;
    server.use(
      http.post('*/invoices/:id/payments', () => {
        calls += 1;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/debts/invoices');
    await user.click(await screen.findByRole('button', { name: copy.invoices.pay('INV-202612-00009') }));
    const dialog = await screen.findByRole('dialog', { name: copy.pay.title('INV-202612-00009') });
    const amount = within(dialog).getByLabelText(copy.pay.amount(copy.pay.usd));
    await user.clear(amount);
    await user.type(amount, '223.01');
    const confirm = within(dialog).getByRole('button', { name: copy.pay.confirm('INV-202612-00009') });
    await user.click(confirm);
    const message = 'المبلغ أكبر من المتبقي على الفاتورة (223 $ = 29,660 ل.س).';
    expect(await within(dialog).findByText(message)).toBeVisible();
    expect(amount).toHaveAccessibleDescription(expect.stringContaining(message) as string);
    // A field error can be fixed and sent again; it is never retried on its own.
    expect(confirm).toBeEnabled();
    expect(calls).toBe(1);
  });

  it('shows the server’s refusal in the payment dialog and is never retried', async () => {
    let calls = 0;
    server.use(
      http.post('*/invoices/:id/payments', () => {
        calls += 1;
        return fail(422, 'validation_failed', 'الفاتورة مدفوعة بالكامل.');
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/debts/invoices');
    await user.click(await screen.findByRole('button', { name: copy.invoices.pay('INV-202612-00014') }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: copy.pay.confirm('INV-202612-00014') });
    await user.click(confirm);
    expect(await within(dialog).findByText('الفاتورة مدفوعة بالكامل.')).toBeVisible();
    expect(confirm).toBeDisabled();
    expect(calls).toBe(1);
  });

  it('filters invoices with debt by customer and overdue', async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get('*/reports/debts', ({ request }) => {
        params = new URL(request.url).searchParams;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/debts/invoices');
    await screen.findByRole('table', { name: copy.invoices.caption });
    await user.click(screen.getByLabelText(copy.invoices.overdueOnly));
    await user.selectOptions(screen.getByLabelText(copy.invoices.sort), copy.invoices.sortOldest);
    await waitFor(() => {
      expect(rowsOf(screen.getByRole('table', { name: copy.invoices.caption }))).toHaveLength(3);
    });
    expect(Object.fromEntries(params ?? [])).toMatchObject({ overdue: '1', sort: 'oldest' });
    await user.type(screen.getByLabelText(copy.invoices.customer), 'لا أحد');
    expect(await screen.findByText(copy.invoices.noMatchTitle)).toBeVisible();
  });

  it('voids a payment only with a reason and shows it as voided', async () => {
    let body: unknown;
    server.use(
      http.post('*/payments/:id/void', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/debts/payments');
    const table = await screen.findByRole('table', { name: copy.payments.caption });
    expect(rowsOf(table)).toHaveLength(7);
    await user.click(screen.getByRole('button', { name: copy.payments.void(7) }));
    const dialog = await screen.findByRole('dialog', { name: copy.voidPayment.title(7) });
    expect(dialog).toHaveTextContent('مخبر الشفاء');
    expect(dialog).toHaveTextContent('INV-202612-00013');
    await user.click(within(dialog).getByRole('button', { name: copy.voidPayment.confirm(7) }));
    expect(await within(dialog).findByText(copy.voidPayment.reasonRequired)).toBeVisible();
    expect(body).toBeUndefined();
    await user.type(within(dialog).getByLabelText(copy.voidPayment.reason), 'سُجّلت بالخطأ');
    await user.click(within(dialog).getByRole('button', { name: copy.voidPayment.confirm(7) }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(body).toEqual({ reason: 'سُجّلت بالخطأ' });
    expect(await screen.findByText(copy.payments.voidReason('سُجّلت بالخطأ'))).toBeVisible();
    expect(screen.queryByRole('button', { name: copy.payments.void(7) })).toBeNull();
    await user.click(screen.getByRole('button', { name: copy.payments.statusVoided }));
    await waitFor(() => {
      expect(rowsOf(screen.getByRole('table', { name: copy.payments.caption }))).toHaveLength(1);
    });
  });
});
