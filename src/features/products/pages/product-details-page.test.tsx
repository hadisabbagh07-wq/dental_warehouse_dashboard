import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { categoriesDb } from '@/fake/db/categories';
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
    expect(prices).toHaveTextContent('طبيب$38.005,050 ل.س');
    expect(prices).toHaveTextContent('طالب$34.004,520 ل.س');
    expect(prices).toHaveTextContent('سعر التكلفة$29.503,920 ل.س');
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

  it('v17: shows what open sales hold, from the server reserved_quantity', async () => {
    productsDb.update(COMPOSITE, { reserved_quantity: 3 });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    const card = (await screen.findByRole('heading', { name: copy.details.stock })).closest('section');
    expect(card).toHaveTextContent('الكمية الحالية6منخفضمحجوز في فواتير مفتوحة: 3');
  });

  it.each([0, undefined])('v17: no reserved line when reserved_quantity is %s', async (reserved) => {
    productsDb.update(COMPOSITE, { reserved_quantity: reserved });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    const card = (await screen.findByRole('heading', { name: copy.details.stock })).closest('section');
    expect(card).toHaveTextContent('الكمية الحالية6');
    expect(card).not.toHaveTextContent('محجوز');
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
    expect(prices).toHaveTextContent('طالب$34.004,520 ل.س');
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
    expect(card).toHaveTextContent('طبيب$34.204,550 ل.س' + copy.details.maxDiscount('10'));
    expect(card).toHaveTextContent('طالب' + copy.details.noLimit);
  });

  it('shows one line "لا يوجد حد للخصم" when neither price has a max discount', async () => {
    productsDb.update(COMPOSITE, { max_discount: { first: null, second: null } });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    const heading = await screen.findByRole('heading', { name: copy.details.minPrices });
    const card = heading.closest('section');
    if (!card) throw new Error('no prices card');
    expect(card).toHaveTextContent(copy.details.minPrices + copy.details.noLimitAtAll);
    expect(card).not.toHaveTextContent(copy.details.noLimit);
    expect(card).not.toHaveTextContent(copy.details.minPricesHint);
  });

  it("names the prices with the main category's own labels when the server sets them (v14)", async () => {
    categoriesDb.update(3, { first_price_label: 'عيادة', second_price_label: 'جامعة' });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    const heading = await screen.findByRole('heading', { name: copy.details.minPrices });
    const card = heading.closest('section');
    if (!card) throw new Error('no prices card');
    expect(await within(card).findAllByText('عيادة')).not.toHaveLength(0);
    expect(card).toHaveTextContent('جامعة');
    expect(card).not.toHaveTextContent('طالب');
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

describe('Product photos (v14)', () => {
  const photos = copy.photos;
  const png = (name: string) => new File(['png'], name, { type: 'image/png' });
  // Page content only: the sidebar has the SAHLI logo image too.
  const photoAlts = () =>
    within(screen.getByRole('main'))
      .getAllByRole('img')
      .map((img) => img.getAttribute('alt'));

  it('adds photos after the current ones; the first becomes the main photo', async () => {
    let form = null as FormData | null;
    server.use(
      http.post('*/products/:id', async ({ request }) => {
        form = await request.clone().formData();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    expect(await screen.findByText(photos.empty)).toBeVisible();
    await user.upload(screen.getByLabelText(photos.add), [png('a.png'), png('b.png')]);
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(form?.get('_method')).toBe('PATCH');
    expect(form?.getAll('images[]')).toHaveLength(2);
    expect(screen.getByText(photos.count(2, 6))).toBeVisible();
    expect(photoAlts()).toEqual(['كومبوزيت ضوئي فيلتك Z350: الصورة 1', 'كومبوزيت ضوئي فيلتك Z350: الصورة 2']);
    expect(screen.getByText(photos.primary)).toBeVisible();
    expect(screen.getByRole('button', { name: photos.moveEarlier(1) })).toBeDisabled();
  });

  it('sets the main photo, moves a photo with the full order, and removes after a confirmation', async () => {
    productsDb.update(COMPOSITE, {
      images: [
        { id: 51, url: 'data:image/png;base64,AA==', is_primary: true },
        { id: 52, url: 'data:image/png;base64,AQ==', is_primary: false },
        { id: 53, url: 'data:image/png;base64,Ag==', is_primary: false },
      ],
      image_url: 'data:image/png;base64,AA==',
    });
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/products/:id/images', async ({ request }) => {
        bodies.push(await request.clone().json());
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    await user.click(await screen.findByRole('button', { name: photos.setPrimary(3) }));
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(bodies[0]).toEqual({ primary_id: 53 });
    expect(productsDb.find(COMPOSITE)?.image_url).toBe('data:image/png;base64,Ag==');

    await user.click(screen.getByRole('button', { name: photos.moveLater(1) }));
    await screen.findByRole('button', { name: photos.setPrimary(1) });
    expect(bodies[1]).toEqual({ order: [52, 51, 53] });

    await user.click(screen.getByRole('button', { name: photos.remove(3) }));
    const dialog = screen.getByRole('dialog', { name: photos.removeTitle(3) });
    expect(dialog).toHaveTextContent(photos.removePrimaryBody);
    await user.click(within(dialog).getByRole('button', { name: photos.remove(3) }));
    expect(await screen.findByText('تم حذف الصورة.')).toBeInTheDocument();
    expect(productsDb.find(COMPOSITE)?.images?.map((i) => [i.id, i.is_primary])).toEqual([
      [52, true],
      [51, false],
    ]);
  });

  it('checks type and count first, and shows the server refusal (too_many_images)', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderAsSuperAdmin(`/products/${String(COMPOSITE)}`);
    const add = await screen.findByLabelText(photos.add);
    await user.upload(add, new File(['x'], 'a.pdf', { type: 'application/pdf' }));
    expect(screen.getByText(photos.notImage)).toBeVisible();
    await user.upload(
      add,
      Array.from({ length: 7 }, (_, i) => png(`${String(i)}.png`)),
    );
    expect(screen.getByText(photos.tooMany(6))).toBeVisible();
    server.use(
      http.post('*/products/:id', () =>
        fail(422, 'too_many_images', 'المنتج ياخد 6 صور بالأكتر.', {
          images: ['المنتج ياخد 6 صور بالأكتر.'],
        }),
      ),
    );
    await user.upload(add, png('a.png'));
    expect(await screen.findByText('المنتج ياخد 6 صور بالأكتر.')).toBeVisible();
  });
});
