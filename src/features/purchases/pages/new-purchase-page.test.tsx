import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { toIsoDate } from '@/core/dates';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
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

function captureBody() {
  const seen: { body?: unknown } = {};
  server.use(
    http.post('*/purchases', async ({ request }) => {
      seen.body = await request.clone().json();
      return undefined;
    }),
  );
  return seen;
}

const f = copy.form;
const Z350 = 'كومبوزيت ضوئي فيلتك Z350';
const TUBES = 'أنابيب جمع الدم EDTA'; // LAB-012, labs: طبيب / عموم

async function addBySearch(user: ReturnType<typeof userEvent.setup>, text: string, name: string) {
  await user.type(screen.getByLabelText(f.search), text);
  await user.click(await screen.findByRole('button', { name: f.addProduct(name) }));
  return screen.findByRole('group', { name: f.lineOf(name) });
}

describe('NewPurchasePage (Phase 4b)', () => {
  it('validates the supplier, at least one line, quantity and unit cost; optional prices start empty and 0 is refused', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases/new');
    await user.click(await screen.findByRole('button', { name: f.save }));
    expect(await screen.findByText(f.supplierRequired)).toBeVisible();
    expect(screen.getByText(f.linesRequired)).toBeVisible();
    const line = await addBySearch(user, 'كومبوزيت', Z350);
    const first = within(line).getByLabelText(f.newPrice('طبيب', 'دولار'));
    const second = within(line).getByLabelText(f.newPrice('طالب', 'دولار'));
    expect(first).toHaveValue('');
    expect(second).toHaveValue('');
    await user.type(first, '0');
    await user.click(screen.getByRole('button', { name: f.save }));
    expect(await within(line).findByText(f.quantityInvalid)).toBeVisible();
    expect(within(line).getByText(f.costRequired)).toBeVisible();
    expect(within(line).getByText(f.priceInvalid)).toBeVisible();
  });

  it('adds lines by search and by barcode / product code, names the new prices by category, and refuses duplicates', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases/new');
    await screen.findByRole('button', { name: f.save });
    await user.type(screen.getByLabelText(f.code), 'LAB-012{Enter}');
    const tubes = await screen.findByRole('group', { name: f.lineOf(TUBES) });
    expect(within(tubes).getByLabelText(f.newPrice('طبيب', 'دولار'))).toBeVisible();
    expect(within(tubes).getByLabelText(f.newPrice('عموم', 'دولار'))).toBeVisible();
    await user.type(screen.getByLabelText(f.code), 'NOPE{Enter}');
    expect(await screen.findByText(f.codeNotFound)).toBeVisible();
    await user.clear(screen.getByLabelText(f.code));
    await user.type(screen.getByLabelText(f.code), 'LAB-012{Enter}');
    expect(await screen.findByText(f.alreadyAdded(TUBES))).toBeVisible();
    expect(screen.getAllByRole('group', { name: /^سطر / })).toHaveLength(1);
    await user.click(within(tubes).getByRole('button', { name: f.removeLine(TUBES) }));
    expect(screen.getByText(f.noLines)).toBeVisible();
  });

  it('saves the purchase with the prices exactly as typed, then opens it with the server totals', async () => {
    const post = captureBody();
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases/new');
    await user.type(await screen.findByLabelText(f.supplier), 'مستودع الشام');
    await user.type(screen.getByLabelText(`${f.supplierInvoice} ${f.optional}`), 'SH-12');
    await user.click(screen.getByRole('button', { name: copy.currency.syp }));
    await user.click(screen.getByLabelText(f.updateCost));
    const line = await addBySearch(user, 'كومبوزيت', Z350);
    await user.type(within(line).getByLabelText(f.quantity), '١٠');
    await user.type(within(line).getByLabelText(f.unitCost('ليرة')), '390,000');
    await user.type(within(line).getByLabelText(f.newPrice('طالب', 'ليرة')), '450000.50');
    await user.click(screen.getByRole('button', { name: f.save }));
    expect(await screen.findByRole('heading', { level: 1, name: 'PUR-202612-00004' })).toBeVisible();
    expect(screen.getByText('تم إدخال فاتورة الشراء وزاد المخزون.')).toBeInTheDocument();
    expect(post.body).toEqual({
      supplier_name: 'مستودع الشام',
      supplier_invoice_number: 'SH-12',
      purchased_at: toIsoDate(new Date()),
      currency: 'syp',
      update_cost_price: false,
      items: [{ product_id: 1, quantity: 10, unit_cost: '390000', second_price: '450000.50' }],
    });
    expect(productsDb.find(1)?.stock_quantity).toBe(16);
    expect(productsDb.find(1)?.prices.cost).toBe('29.50');
  });

  it('maps server errors on a line (items.0.unit_cost) to that line', async () => {
    server.use(
      http.post('*/purchases', () =>
        fail(422, 'validation_failed', 'سعر الشراء غير مقبول.', {
          'items.0.unit_cost': ['سعر الشراء غير مقبول.'],
        }),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/stock/purchases/new');
    await user.type(await screen.findByLabelText(f.supplier), 'مستودع الشام');
    const line = await addBySearch(user, 'كومبوزيت', Z350);
    await user.type(within(line).getByLabelText(f.quantity), '2');
    await user.type(within(line).getByLabelText(f.unitCost('دولار')), '30');
    await user.click(screen.getByRole('button', { name: f.save }));
    expect(await within(line).findByText('سعر الشراء غير مقبول.')).toBeVisible();
    await waitFor(() => {
      expect(within(line).getByLabelText(f.unitCost('دولار'))).toHaveFocus();
    });
  });
});
