import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { purchasesCopy as copy } from '../copy';

/** Signs the fake super admin in and renders the app at `path`. */
function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

describe('PurchasesPage (Phase 4b)', () => {
  it('lists purchases newest first with the server totals and status labels', async () => {
    renderAsSuperAdmin('/stock/purchases');
    const table = await screen.findByRole('table', { name: copy.list.tableCaption });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      'PUR-202612-000033M الشرق الأوسطME-229110 كانون الأول 20262 صنف · 8 قطعة$230.002,990,000 ل.سمُدخلة للمستودعالمدير العام',
      'PUR-202612-00002مستودع الشام5 كانون الأول 20261 صنف · 10 قطعة$295.003,835,000 ل.سملغاةالمدير العام',
      'PUR-202612-00001شركة الأمل للتجهيزات الطبيةA-77812 كانون الأول 20262 صنف · 300 قطعة$530.006,890,000 ل.سمُدخلة للمستودعريم (الريسبشن)',
    ]);
    expect(screen.getByRole('link', { name: copy.list.add })).toHaveAttribute('href', '/stock/purchases/new');
  });

  it('sends supplier, date range and status filters to the server', async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get('*/purchases', ({ request }) => {
        params = new URL(request.url).searchParams;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases?from=2026-12-03&to=2026-12-31');
    await screen.findByRole('table', { name: copy.list.tableCaption });
    await user.selectOptions(screen.getByLabelText(copy.list.status), copy.list.statusFinal);
    await user.type(screen.getByLabelText(copy.list.supplier), 'الشرق');
    await waitFor(() => {
      expect(params?.get('supplier')).toBe('الشرق');
    });
    expect(params?.get('status')).toBe('final');
    expect(params?.get('date_from')).toBe('2026-12-03');
    expect(params?.get('date_to')).toBe('2026-12-31');
    await waitFor(() => {
      expect(screen.getByText('صفحة 1 من 1 · 1 نتيجة')).toBeInTheDocument();
    });
  });

  it('says what to do when nothing matches', async () => {
    renderAsSuperAdmin('/stock/purchases?supplier=لا-يوجد');
    expect(await screen.findByText(copy.list.noMatchTitle)).toBeVisible();
    expect(screen.getByRole('button', { name: copy.list.clearFilters })).toBeVisible();
  });
});

describe('PurchaseDetailsPage (Phase 4b)', () => {
  it('shows the supplier, each line with unit cost and line total, and the server total', async () => {
    renderAsSuperAdmin('/stock/purchases/1');
    expect(await screen.findByRole('heading', { level: 1, name: 'PUR-202612-00001' })).toBeVisible();
    const table = screen.getByRole('table', { name: copy.details.lines });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      'باراسيتامول 500 ملغPH-001200$0.8511,050 ل.س$170.002,210,000 ل.س540',
      'قفازات طبية لاتكسPH-114100$3.6046,800 ل.س$360.004,680,000 ل.س300',
      'إجمالي الفاتورة$530.006,890,000 ل.س',
    ]);
  });

  it('cancels after a confirmation that names it and the stock it removes', async () => {
    let calls = 0;
    server.use(
      http.post('*/purchases/:id/cancel', () => {
        calls += 1;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases/1');
    await user.click(await screen.findByRole('button', { name: copy.details.cancel }));
    const dialog = await screen.findByRole('dialog', { name: copy.details.cancelTitle('PUR-202612-00001') });
    expect(dialog).toHaveTextContent('باراسيتامول 500 ملغ−200');
    expect(dialog).toHaveTextContent('قفازات طبية لاتكس−100');
    await user.click(
      within(dialog).getByRole('button', { name: copy.details.cancelConfirm('PUR-202612-00001') }),
    );
    expect(await screen.findByText('تم إلغاء فاتورة الشراء ونقص المخزون.')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: copy.details.cancel })).toBeNull();
    });
    expect(screen.getByText('ملغاة')).toBeVisible();
    expect(productsDb.find(2)?.stock_quantity).toBe(340);
    expect(calls).toBe(1);
  });

  it('refuses to cancel a partly sold purchase (bought 200, 50 left): server message, only "تراجع"', async () => {
    productsDb.update(2, { stock_quantity: 50 });
    let calls = 0;
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/purchases/1/cancel')) calls += 1;
    });
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases/1');
    await user.click(await screen.findByRole('button', { name: copy.details.cancel }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', {
      name: copy.details.cancelConfirm('PUR-202612-00001'),
    });
    await user.click(confirm);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'المخزون غير كافٍ للمنتج «باراسيتامول 500 ملغ» (المتاح: 50).',
    );
    expect(confirm).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: copy.details.keep })).toBeEnabled();
    await user.click(confirm);
    expect(calls).toBe(1);
    server.events.removeAllListeners('request:start');
    expect(productsDb.find(2)?.stock_quantity).toBe(50);
    await user.click(within(dialog).getByRole('button', { name: copy.details.keep }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: copy.details.cancel })).toBeEnabled();
  });

  it('a cancelled purchase says who cancelled it and offers no cancel', async () => {
    renderAsSuperAdmin('/stock/purchases/2');
    expect(await screen.findByText(/ألغاها المدير العام في 5 كانون الأول 2026/)).toBeVisible();
    expect(screen.queryByRole('button', { name: copy.details.cancel })).toBeNull();
  });
});
