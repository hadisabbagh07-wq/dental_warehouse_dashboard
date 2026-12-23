import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { ar } from '@/core/i18n/ar';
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
    const image = new File(['png'], 'strip.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(`${copy.image} ${copy.optional}`), image);
    await user.click(save());

    expect(await screen.findByRole('heading', { level: 1, name: 'شريط قياس السكر' })).toBeVisible();
    expect(screen.getByText('تمت الإضافة بنجاح.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/products/19');
    expect(Object.fromEntries([...(form?.entries() ?? [])].filter(([k]) => k !== 'image'))).toEqual({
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
    expect(form?.get('image')).toHaveProperty('name', 'strip.png');
    expect(productsDb.find(19)?.image_url).toMatch(/^data:image\/png;base64,/);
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

  it('edits with the server values prefilled and PUTs the new price', async () => {
    let body: unknown;
    server.use(
      http.put('*/products/:id', async ({ request }) => {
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
    expect(body).toMatchObject({
      first_price: '39',
      second_price: '34.00',
      cost_price: '29.50',
      category_id: 11,
    });
  });

  it('sends a new image with the fake-only multipart update (BF-14)', async () => {
    capabilities.productImageChange = true;
    let method: string | null = null;
    server.use(
      http.post('*/products/:id', async ({ request }) => {
        method = (await request.clone().formData()).get('_method') as string | null;
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/1/edit');
    await user.upload(
      await screen.findByLabelText(`${copy.image} ${copy.optional}`),
      new File(['png'], 'z350.png', { type: 'image/png' }),
    );
    await user.click(save());
    expect(await screen.findByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(method).toBe('PUT');
    expect(productsDb.find(1)?.image_url).toMatch(/^data:image\/png/);
  });
});

describe('Product form on the real API today', () => {
  it('says changing the image is not available yet (BF-14), and a new product can still send one', async () => {
    renderAsSuperAdmin('/products/1/edit');
    expect(await screen.findByText(`${copy.imageChange}: ${ar.unavailable}`)).toBeInTheDocument();
    expect(screen.queryByLabelText(`${copy.image} ${copy.optional}`)).not.toBeInTheDocument();
    cleanup();
    renderAsSuperAdmin('/products/new');
    expect(await screen.findByLabelText(`${copy.image} ${copy.optional}`)).toBeInTheDocument();
  });
});
