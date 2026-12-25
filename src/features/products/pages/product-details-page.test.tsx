import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { productsCopy as copy } from '../copy';

/** Signs the fake super admin in and renders the app at `path`. */
function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const COMPOSITE = 1; // كومبوزيت ضوئي فيلتك Z350 (dental)

describe('ProductDetailsPage (Phase 2b)', () => {
  it('shows the prices under the names of the main category, with SYP and the cost', async () => {
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'كومبوزيت ضوئي فيلتك Z350' })).toBeVisible();
    const prices = screen.getByRole('heading', { name: copy.details.prices }).closest('section');
    if (!prices) throw new Error('no prices card');
    expect(prices).toHaveTextContent('طبيب$38.00494,000 ل.س');
    expect(prices).toHaveTextContent('طالب$34.00442,000 ل.س');
    expect(prices).toHaveTextContent('سعر التكلفة$29.50383,500 ل.س');
    expect(screen.getByText('أسنان › حشوات', { selector: 'dd' })).toBeInTheDocument();
  });

  it('shows a product imported without maker, barcode, description or image (v14)', async () => {
    productsDb.update(COMPOSITE, { manufacturer: null, barcode: null, description: null, image_url: null });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'كومبوزيت ضوئي فيلتك Z350' })).toBeVisible();
    const info = screen.getByRole('heading', { name: copy.details.info }).closest('section');
    if (!info) throw new Error('no info card');
    expect(within(info).getByText(copy.details.manufacturer).nextSibling).toHaveTextContent('—');
    expect(screen.queryByText('وصل ردّ غير متوقع', { exact: false })).not.toBeInTheDocument();
  });

  it('shows "غير محدد" for an unknown price and cost, never 0 (v14)', async () => {
    const composite = productsDb.find(COMPOSITE);
    if (!composite) throw new Error('fixture');
    productsDb.update(COMPOSITE, { prices: { first: '0', second: composite.prices.second, cost: '0' } });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'كومبوزيت ضوئي فيلتك Z350' })).toBeVisible();
    const prices = screen.getByRole('heading', { name: copy.details.prices }).closest('section');
    if (!prices) throw new Error('no prices card');
    expect(prices).toHaveTextContent(`طبيب${copy.unknownPrice}`);
    expect(prices).toHaveTextContent('طالب$34.00442,000 ل.س');
    expect(prices).toHaveTextContent(`سعر التكلفة${copy.unknownPrice}`);
    expect(prices).not.toHaveTextContent('$0.00');
    // v14 PATCH sends is_active only, so a product with unknown prices can be stopped too.
    await userEvent.setup().click(screen.getByRole('button', { name: copy.details.deactivate }));
    expect(await screen.findByRole('button', { name: copy.details.activate })).toBeVisible();
    expect(productsDb.find(COMPOSITE)?.prices).toMatchObject({ first: '0', cost: '0' });
  });

  it('shows the lowest selling prices the server computed from the max discount (v14)', async () => {
    productsDb.update(COMPOSITE, { max_discount: { first: '10', second: null } });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    const heading = await screen.findByRole('heading', { name: copy.details.minPrices });
    const card = heading.closest('section');
    if (!card) throw new Error('no prices card');
    // 38.00 − 10 % = 34.20 (fake server).
    expect(card).toHaveTextContent('طبيب$34.20444,600 ل.س' + copy.details.maxDiscount('10'));
    expect(card).toHaveTextContent('طالب' + copy.details.noLimit);
  });

  it('deactivates the product with a PATCH that sends is_active only (v14)', async () => {
    let body: unknown;
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    await user.click(await screen.findByRole('button', { name: copy.details.deactivate }));
    expect(await screen.findByRole('button', { name: copy.details.activate })).toBeVisible();
    expect(screen.getByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(body).toEqual({ is_active: false });
    expect(productsDb.find(COMPOSITE)?.is_active).toBe(false);
  });

  it('shows the server message when the change is refused', async () => {
    server.use(http.patch('*/products/:id', () => fail(403, 'forbidden', 'لا تملك صلاحية تعديل المنتج.')));
    const user = userEvent.setup();
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    await user.click(await screen.findByRole('button', { name: copy.details.deactivate }));
    expect(await screen.findByText('لا تملك صلاحية تعديل المنتج.')).toBeVisible();
  });

  it('deletes after a confirmation that names the product, then returns to the list', async () => {
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    await user.click(await screen.findByRole('button', { name: copy.details.remove }));
    const dialog = screen.getByRole('dialog', { name: 'حذف «كومبوزيت ضوئي فيلتك Z350»؟' });
    await user.click(within(dialog).getByRole('button', { name: 'حذف كومبوزيت ضوئي فيلتك Z350' }));
    expect(await screen.findByText('تم حذف المنتج بنجاح.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/products');
    expect(productsDb.find(COMPOSITE)).toBeNull();
  });

  it('says the product does not exist on 404', async () => {
    renderAsSuperAdmin('/products/999');
    expect(await screen.findByText(copy.details.notFoundBody)).toBeVisible();
    expect(screen.getAllByRole('link', { name: copy.details.back }).length).toBeGreaterThan(0);
  });
});
