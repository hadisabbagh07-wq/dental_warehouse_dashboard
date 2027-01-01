import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { stockMovementsDb } from '@/fake/db/stock-movements';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { stockCopy as copy } from '../copy';

/** Signs the fake super admin in and renders the app at `path`. */
function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const COMPOSITE = 1; // كومبوزيت ضوئي فيلتك Z350: 6 in stock, alert 10

describe('StockPage (Phase 4a)', () => {
  it('shows the inventory summary from the server and the stock of each product', async () => {
    renderAsSuperAdmin('/stock');
    const summary = await screen.findByLabelText(copy.inventory.label);
    await waitFor(() => {
      expect(summary).toHaveTextContent('المنتجات18النشطة 17');
    });
    expect(summary).toHaveTextContent('مخزون منخفض5');
    expect(summary).toHaveTextContent('قيمة المخزون بسعر التكلفة$5,043.30669,640 ل.س');
    const table = await screen.findByRole('table', { name: copy.page.tableCaption });
    const row = within(table).getByRole('row', { name: /كومبوزيت ضوئي فيلتك Z350/ });
    expect(row).toHaveTextContent('610منخفض');
  });

  it('filters to low stock only (in the URL)', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock');
    await screen.findByRole('table', { name: copy.page.tableCaption });
    await user.click(screen.getByLabelText(copy.page.lowStock));
    await waitFor(() => {
      expect(screen.getByText('صفحة 1 من 1 · 5 نتيجة')).toBeInTheDocument();
    });
  });

  it('adds stock with a required reason, sent as note with type purchase', async () => {
    let body: unknown;
    server.use(
      http.post('*/products/:id/stock', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock');
    await user.click(
      await screen.findByRole('button', { name: copy.page.addStockTo('كومبوزيت ضوئي فيلتك Z350') }),
    );
    const dialog = await screen.findByRole('dialog', { name: copy.adjust.title('كومبوزيت ضوئي فيلتك Z350') });
    await user.click(within(dialog).getByRole('button', { name: copy.adjust.save }));
    expect(await within(dialog).findByText(copy.adjust.quantityRequired)).toBeVisible();
    expect(within(dialog).getByText(copy.adjust.reasonRequired)).toBeVisible();
    await user.type(within(dialog).getByLabelText(copy.adjust.quantity), '0');
    await user.type(within(dialog).getByLabelText(copy.adjust.reason), 'جرد');
    await user.click(within(dialog).getByRole('button', { name: copy.adjust.save }));
    expect(await within(dialog).findByText(copy.adjust.invalidQuantity)).toBeVisible();
    await user.clear(within(dialog).getByLabelText(copy.adjust.quantity));
    await user.type(within(dialog).getByLabelText(copy.adjust.quantity), '١٢');
    await user.click(within(dialog).getByRole('button', { name: copy.adjust.save }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(body).toEqual({ quantity: 12, type: 'purchase', note: 'جرد' });
    expect(productsDb.find(COMPOSITE)?.stock_quantity).toBe(18);
    const row = within(screen.getByRole('table', { name: copy.page.tableCaption })).getByRole('row', {
      name: /كومبوزيت ضوئي فيلتك Z350/,
    });
    await waitFor(() => {
      expect(row).toHaveTextContent('1810متوفر');
    });
  });

  it("shows the server's message when adding stock fails (never retried)", async () => {
    let calls = 0;
    server.use(
      http.post('*/products/:id/stock', () => {
        calls += 1;
        return fail(500, 'server_error', 'حدث خطأ في الخادم.');
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin(`/stock/${String(COMPOSITE)}`);
    await user.click(await screen.findByRole('button', { name: copy.page.addStock }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(copy.adjust.quantity), '5');
    await user.type(within(dialog).getByLabelText(copy.adjust.reason), 'جرد');
    await user.click(within(dialog).getByRole('button', { name: copy.adjust.save }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('حدث خطأ في الخادم.');
    expect(calls).toBe(1);
  });
});

describe('ProductStockPage (Phase 4a)', () => {
  it('shows the quantity and the movements, newest first, with signed quantities', async () => {
    renderAsSuperAdmin(`/stock/${String(COMPOSITE)}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'كومبوزيت ضوئي فيلتك Z350' })).toBeVisible();
    const table = await screen.findByRole('table', { name: copy.product.movements });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      '14 كانون الأول 2026 في 1:30 مبيع−2فاتورة بيعسامر (وركر)فاتورة INV-202612-00011',
      '11 كانون الأول 2026 في 12:00 متعديل−1يدويالمدير العامعبوة مكسورة',
      '10 كانون الأول 2026 في 11:30 صإدخال+4فاتورة شراءالمدير العامفاتورة شراء PUR-202612-00003',
      '9 كانون الأول 2026 في 1:00 ممرتجع+1فاتورة بيعسامر (وركر)مرتجع من الفاتورة INV-202612-00010',
      '8 كانون الأول 2026 في 1:30 مبيع−2فاتورة بيعسامر (وركر)فاتورة INV-202612-00010',
      '5 كانون الأول 2026 في 3:40 مإلغاء إدخال−10فاتورة شراءالمدير العامإلغاء فاتورة شراء PUR-202612-00002',
      '5 كانون الأول 2026 في 2:00 مإدخال+10فاتورة شراءالمدير العامفاتورة شراء PUR-202612-00002',
      '1 تشرين الثاني 2026 في 11:00 صإدخال+6يدويالمدير العامرصيد افتتاحي',
    ]);
  });

  it('a sale added by photo (source ai, before v17) reads as a sale invoice', async () => {
    const row = stockMovementsDb.forProduct(COMPOSITE).find((movement) => movement.type === 'sale');
    if (!row) throw new Error('fixture');
    row.source = 'ai';
    renderAsSuperAdmin(`/stock/${String(COMPOSITE)}`);
    const table = await screen.findByRole('table', { name: copy.product.movements });
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('بيع−2فاتورة بيع');
    expect(table).not.toHaveTextContent('غير معروف');
  });

  it('says when the product does not exist', async () => {
    renderAsSuperAdmin('/stock/9999');
    expect(await screen.findByRole('heading', { level: 1, name: copy.product.notFoundTitle })).toBeVisible();
  });
});

describe('StockPage units (proposed v15, fake-only)', () => {
  it('shows the server stock breakdown under the base quantity only when units are on', async () => {
    capabilities.units = false;
    renderAsSuperAdmin('/stock?q=باراسيتامول');
    const table = await screen.findByRole('table', { name: copy.page.tableCaption });
    const row = await within(table).findByRole('row', { name: /باراسيتامول/ });
    expect(row).not.toHaveTextContent('كرتونة');
  });

  it('reads the breakdown biggest unit first', async () => {
    capabilities.units = true;
    renderAsSuperAdmin('/stock?q=باراسيتامول');
    const table = await screen.findByRole('table', { name: copy.page.tableCaption });
    const row = await within(table).findByRole('row', { name: /باراسيتامول/ });
    expect(row).toHaveTextContent('540بالوحدات: كرتونة: 1، علبة: 4');
  });
});
