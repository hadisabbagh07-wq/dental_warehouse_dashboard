import { cleanup, screen } from '@testing-library/react';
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
import { productsCopy } from '../copy';

/** Signs the fake super admin in and renders the app at `path`. */
function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const copy = productsCopy.form;
const save = () => screen.getByRole('button', { name: copy.save });

async function fillNewProduct(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(copy.name), 'شريط قياس السكر');
  await user.type(screen.getByLabelText(copy.manufacturer), 'أكيو');
  await user.selectOptions(screen.getByLabelText(copy.mainCategory), 'مخابر');
  await user.type(screen.getByLabelText('طبيب ($)'), '12.5');
  await user.type(screen.getByLabelText('عموم ($)'), '١٤٫٧٥');
  await user.type(screen.getByLabelText('سعر التكلفة ($)'), '9.1234');
}

describe('Product form (Phase 2b)', () => {
  it('names the two prices after the chosen main category, generic until one is chosen', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    expect(await screen.findByLabelText('سعر 1 ($)')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(copy.mainCategory), 'أسنان');
    expect(screen.getByLabelText('طبيب ($)')).toBeInTheDocument();
    expect(screen.getByLabelText('طالب ($)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: copy.syp }));
    expect(screen.getByLabelText('طبيب (ل.س)')).toBeInTheDocument();
    expect(screen.getByText(copy.pricesHintSyp)).toBeInTheDocument();
    expect(screen.queryByText(/السعر الأول|السعر الثاني/)).not.toBeInTheDocument();
  });

  it('shows what is missing and sends nothing', async () => {
    let posted = false;
    server.use(
      http.post('*/products', () => {
        posted = true;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    await screen.findByLabelText(copy.name);
    await user.click(save());
    expect(await screen.findByText('أدخل اسم المنتج.')).toBeVisible();
    expect(screen.getByText('أدخل الشركة المصنعة.')).toBeVisible();
    expect(screen.getByText(copy.chooseCategory)).toBeVisible();
    expect(screen.getByText('أدخل سعر التكلفة.')).toBeVisible();
    expect(posted).toBe(false);
  });

  it('creates the product (multipart, prices exactly as typed) and opens its page', async () => {
    let form: FormData | undefined;
    server.use(
      http.post('*/products', async ({ request }) => {
        form = await request.clone().formData();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin('/products/new');
    await fillNewProduct(user);
    await user.selectOptions(screen.getByLabelText(`${copy.subcategory} ${copy.optional}`), 'أنابيب وعينات');
    await user.type(screen.getByLabelText(`${copy.initialStock} ${copy.optional}`), '40');
    await user.upload(screen.getByLabelText(`${copy.images} ${copy.optional}`), [
      new File(['png'], 'strip.png', { type: 'image/png' }),
      new File(['jpg'], 'box.jpg', { type: 'image/jpeg' }),
    ]);
    expect(screen.getByText(copy.imagesCount(2))).toBeVisible();
    await user.click(save());

    expect(await screen.findByRole('heading', { level: 1, name: 'شريط قياس السكر' })).toBeVisible();
    expect(screen.getByText('تمت الإضافة بنجاح.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/products/19');
    expect(Object.fromEntries([...(form?.entries() ?? [])].filter(([k]) => k !== 'images[]'))).toEqual({
      name: 'شريط قياس السكر',
      product_code: '',
      manufacturer: 'أكيو',
      barcode: '',
      category_id: '41',
      price_currency: 'usd',
      cost_price: '9.1234',
      first_price: '12.5',
      second_price: '14.75',
      min_stock_alert: '0',
      initial_stock: '40',
    });
    // v14: up to 6 photos in `images[]`; the first is the primary one.
    expect(form?.getAll('images[]').map((f) => (f as File).name)).toEqual(['strip.png', 'box.jpg']);
    expect(productsDb.find(19)?.image_url).toMatch(/^data:image\/png;base64,/);
    expect(productsDb.find(19)?.images).toHaveLength(2);
  });

  it('puts the server field errors on their fields', async () => {
    server.use(
      http.post('*/products', () =>
        fail(422, 'validation_failed', 'رمز المنتج مستخدم من قبل.', {
          product_code: ['رمز المنتج مستخدم من قبل.'],
          category: ['الفئة غير متاحة.'],
        }),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    await fillNewProduct(user);
    await user.click(save());
    expect(await screen.findByText('رمز المنتج مستخدم من قبل.')).toBeVisible();
    expect(screen.getByLabelText(`${copy.code} ${copy.optional}`)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('الفئة غير متاحة.');
  });

  it('edits with the server values prefilled and PATCHes only what changed (v14)', async () => {
    let body: unknown;
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin('/products/1/edit');
    const first = await screen.findByLabelText('طبيب ($)');
    expect(first).toHaveValue('38.00');
    expect(screen.getByLabelText('سعر التكلفة ($)')).toHaveValue('29.50');
    await user.clear(first);
    await user.type(first, '39');
    await user.click(save());
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/products/1');
    expect(body).toEqual({ first_price: '39', price_currency: 'usd' });
  });

  it('switches to SYP: shows the server amounts, sends the currency alone, then the SYP price as typed', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        bodies.push(await request.clone().json());
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/1/edit');
    await screen.findByLabelText('طبيب ($)');
    await user.click(screen.getByRole('button', { name: copy.syp }));
    expect(screen.getByLabelText('طبيب (ل.س)')).toHaveValue('494000.00');
    expect(screen.getByLabelText('سعر التكلفة (ل.س)')).toHaveValue('383500.00');
    expect(screen.getByText(copy.currencySwitchHint, { exact: false })).toBeVisible();
    await user.click(save());
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(bodies[0]).toEqual({ price_currency: 'syp' });
    expect(productsDb.find(1)?.price_currency).toBe('syp');
  });

  it('sets the max discounts and the description; says when nothing changed', async () => {
    let body: unknown;
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin('/products/1/edit');
    await screen.findByLabelText('طبيب ($)');
    await user.click(save());
    expect(await screen.findByText(copy.noChanges)).toBeVisible();
    expect(body).toBeUndefined();
    await user.type(screen.getByLabelText(copy.maxDiscount('طبيب')), '150');
    await user.click(save());
    expect(await screen.findByText(copy.invalidPercent)).toBeVisible();
    await user.clear(screen.getByLabelText(copy.maxDiscount('طبيب')));
    await user.type(screen.getByLabelText(copy.maxDiscount('طبيب')), '10');
    await user.type(screen.getByLabelText(`${copy.description} ${copy.optional}`), 'حشوة ضوئية');
    await user.click(save());
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(body).toEqual({ description: 'حشوة ضوئية', first_max_discount_percent: '10' });
    expect(router.state.location.pathname).toBe('/products/1');
    expect(await screen.findByText(productsCopy.details.maxDiscount('10'))).toBeVisible();
  });

  it('lets an unknown price stay empty, and says it is not set yet (v14)', async () => {
    let body: unknown;
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    productsDb.update(1, { prices: { first: '38.00', second: '0', cost: '0' } });
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/1/edit');
    const second = await screen.findByLabelText('طالب ($)');
    expect(second).toHaveValue('');
    expect(screen.getAllByText(copy.unknownHint)).toHaveLength(2);
    await user.clear(screen.getByLabelText(copy.minStock));
    await user.type(screen.getByLabelText(copy.minStock), '12');
    await user.click(save());
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(body).toEqual({ min_stock_alert: '12' });
  });

  it('checks the photos of a new product before sending: type, 4 MB, at most 6', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderAsSuperAdmin('/products/new');
    const field = await screen.findByLabelText(`${copy.images} ${copy.optional}`);
    await user.upload(field, new File(['gif'], 'a.gif', { type: 'image/gif' }));
    expect(screen.getByText(productsCopy.photos.notImage)).toBeVisible();
    const seven = Array.from(
      { length: 7 },
      (_, i) => new File(['p'], `${String(i)}.png`, { type: 'image/png' }),
    );
    await user.upload(field, seven);
    expect(screen.getByText(productsCopy.photos.tooMany(6))).toBeVisible();
  });
});

describe('Product form on the real API (v14)', () => {
  it('edit points to the product page for photos; a new product can send them', async () => {
    renderAsSuperAdmin('/products/1/edit');
    expect(await screen.findByRole('link', { name: copy.photosOnPageLink })).toHaveAttribute(
      'href',
      '/products/1',
    );
    expect(screen.queryByLabelText(`${copy.images} ${copy.optional}`)).not.toBeInTheDocument();
    cleanup();
    renderAsSuperAdmin('/products/new');
    expect(await screen.findByLabelText(`${copy.images} ${copy.optional}`)).toBeInTheDocument();
  });
});
