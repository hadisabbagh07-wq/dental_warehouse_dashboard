import { http, type HttpHandler } from 'msw';
import { categoryById } from '../db/categories';
import { type FakeProduct, isLowStock, productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb } from '../db/users';
import { minorHalfUp, pairJson, sypToUsdCents, toAmount, usdToSyp } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

const RATE = 13_000n;
const pair = (usd: string) => {
  const usdCents = minorHalfUp(usd);
  return pairJson({ usd: usdCents, syp: usdToSyp(usdCents, RATE) });
};

/** The product's category with its current names (categories can be renamed or moved). */
export const liveCategory = (p: Pick<FakeProduct, 'category'>) => categoryById(p.category.id) ?? p.category;

const mainKeyOf = (category: ReturnType<typeof liveCategory>) => category.parent?.key ?? category.key;
const unknown = (usd: string) => minorHalfUp(usd) === 0n;

/** `Product` (docs/api_contract.md §4, Postman v14); the super admin sees `prices.cost`. */
export function productJson(p: FakeProduct) {
  const category = liveCategory(p);
  return {
    id: p.id,
    name: p.name,
    product_code: p.product_code,
    manufacturer: p.manufacturer,
    barcode: p.barcode,
    description: p.description,
    image_url: p.image_url,
    images: p.image_url === null ? [] : [{ id: p.id, url: p.image_url, sort_order: 0, is_primary: true }],
    category_key: mainKeyOf(category),
    category,
    price_currency: 'usd',
    prices: { first: pair(p.prices.first), second: pair(p.prices.second), cost: pair(p.prices.cost) },
    // v14: an unknown price is 0 and listed here.
    missing_prices: (['first', 'second'] as const).filter((tier) => unknown(p.prices[tier])),
    cost_missing: unknown(p.prices.cost),
    first_max_discount_percent: null,
    second_max_discount_percent: null,
    min_prices: { first: null, second: null },
    stock_quantity: p.stock_quantity,
    min_stock_alert: p.min_stock_alert,
    is_low_stock: isLowStock(p),
    is_active: p.is_active,
    created_at: p.created_at,
  };
}

const NOT_FOUND = 'المنتج غير موجود.';
const INVALID = 'البيانات المدخلة غير صحيحة.';
const PRICE = /^\d{1,9}(\.\d{1,4})?$/;
const WHOLE = /^\d{1,9}$/;

type Fields = Record<string, string | undefined>;
interface Validated {
  fields: Pick<
    FakeProduct,
    | 'name'
    | 'product_code'
    | 'manufacturer'
    | 'barcode'
    | 'category'
    | 'prices'
    | 'min_stock_alert'
    | 'is_active'
  >;
  initialStock: number;
}

/** Laravel-like validation of the product fields (Arabic messages, 422 `validation_failed`). */
function validate(fields: Fields, existing: FakeProduct | null): Validated | Response {
  const errors: Record<string, string[]> = {};
  const required = (key: string, message: string) => {
    const value = fields[key]?.trim() ?? '';
    if (value === '') errors[key] = [message];
    return value;
  };
  const name = required('name', 'اسم المنتج مطلوب.');
  const manufacturer = required('manufacturer', 'الشركة المصنعة مطلوبة.');
  const category = categoryById(Number.parseInt(fields['category_id'] ?? '', 10));
  if (!category) errors['category_id'] = ['اختر فئة المنتج.'];
  const code = fields['product_code']?.trim() ?? '';
  if (code !== '' && productsDb.codeTaken(code, existing?.id))
    errors['product_code'] = ['رمز المنتج مستخدم من قبل.'];
  const currency = fields['price_currency'] === 'syp' ? 'syp' : 'usd';
  const price = (key: string, label: string): string => {
    const value = required(key, `${label} مطلوب.`);
    if (value !== '' && !PRICE.test(value)) errors[key] = [`${label} يجب أن يكون رقماً موجباً.`];
    if (errors[key]) return '0';
    // The server converts SYP to USD at the current rate (fake: 13,000).
    const usdCents = currency === 'syp' ? sypToUsdCents(minorHalfUp(value), RATE) : minorHalfUp(value);
    return toAmount(usdCents);
  };
  const cost = price('cost_price', 'سعر التكلفة');
  const first = price('first_price', 'السعر');
  const second = price('second_price', 'السعر');
  const whole = (key: string, fallback: number) => {
    const value = fields[key]?.trim() ?? '';
    if (value === '') return fallback;
    if (!WHOLE.test(value)) errors[key] = ['أدخل عدداً صحيحاً.'];
    return Number.parseInt(value, 10) || 0;
  };
  const minStock = whole('min_stock_alert', existing?.min_stock_alert ?? 0);
  const initialStock = whole('initial_stock', 0);
  if (Object.keys(errors).length > 0 || !category) {
    return fail(422, 'validation_failed', Object.values(errors)[0]?.[0] ?? INVALID, errors);
  }
  const active = fields['is_active'];
  const barcode = fields['barcode']?.trim() ?? '';
  const product: Validated['fields'] = {
    name,
    manufacturer,
    product_code: code === '' ? `P-${String(existing?.id ?? productsDb.nextId()).padStart(5, '0')}` : code,
    barcode: barcode === '' ? null : barcode,
    category,
    prices: { cost, first, second },
    min_stock_alert: minStock,
    is_active: active === undefined ? (existing?.is_active ?? true) : active === '1' || active === 'true',
  };
  return { fields: product, initialStock };
}

async function imageDataUrl(file: FormDataEntryValue | null): Promise<string | null> {
  // Duck-typed: in tests the request's File comes from another realm than jsdom's `File`.
  if (file === null || typeof file === 'string' || file.size === 0) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return `data:${file.type || 'image/png'};base64,${btoa(binary)}`;
}

function formFields(form: FormData): Fields {
  const fields: Fields = {};
  form.forEach((value, key) => {
    if (typeof value === 'string') fields[key] = value;
  });
  return fields;
}

function jsonFields(body: unknown): Fields {
  const fields: Fields = {};
  if (typeof body === 'object' && body !== null) {
    for (const [key, value] of Object.entries(body)) {
      if (typeof value === 'string' || typeof value === 'number') fields[key] = String(value);
      if (typeof value === 'boolean') fields[key] = value ? '1' : '0';
    }
  }
  return fields;
}

const idOf = (params: Record<string, string | readonly string[] | undefined>) =>
  Number.parseInt(String(params['id']), 10);

function applyUpdate(product: FakeProduct, valid: Validated, image: string | null) {
  return productsDb.update(product.id, { ...valid.fields, ...(image === null ? {} : { image_url: image }) });
}

export const productsHandlers: HttpHandler[] = [
  http.get(`${API}/products`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    const search = params.get('search')?.trim() ?? '';
    const manufacturer = params.get('manufacturer')?.trim() ?? '';
    const categoryId = Number.parseInt(params.get('category_id') ?? '', 10);
    const categoryKey = params.get('category_key');
    const active = params.get('is_active'); // fake-only until BF-11
    let list = [...productsDb.all()].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    if (params.get('low_stock') === '1') {
      list = list.filter(isLowStock).sort((a, b) => a.stock_quantity - b.stock_quantity);
    }
    if (search !== '') {
      list = list.filter((p) =>
        [p.name, p.product_code, p.barcode ?? '', p.manufacturer ?? ''].some((field) =>
          field.includes(search),
        ),
      );
    }
    if (manufacturer !== '') list = list.filter((p) => (p.manufacturer ?? '').includes(manufacturer));
    if (!Number.isNaN(categoryId)) {
      list = list.filter((p) => {
        const category = liveCategory(p);
        return category.id === categoryId || category.parent?.id === categoryId;
      });
    }
    if (categoryKey) {
      list = list.filter((p) => {
        const category = liveCategory(p);
        return (category.parent === null ? category.key : category.parent.key) === categoryKey;
      });
    }
    if (active === '1' || active === '0') list = list.filter((p) => p.is_active === (active === '1'));
    return ok({
      items: list.slice((page - 1) * perPage, page * perPage).map(productJson),
      pagination: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(list.length / perPage)),
        per_page: perPage,
        total: list.length,
      },
    });
  }),

  http.get(`${API}/products/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    return product ? ok(productJson(product)) : fail(404, 'product_not_found', NOT_FOUND);
  }),

  /** v12: a barcode or a product_code; 404 `product_not_found` otherwise. */
  http.get(`${API}/products/barcode/:code`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const code = String(params['code']).trim();
    const product = productsDb.all().find((p) => p.barcode === code || p.product_code === code);
    return product ? ok(productJson(product)) : fail(404, 'product_not_found', NOT_FOUND);
  }),

  // multipart/form-data, image optional (v12).
  http.post(`${API}/products`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const form = await request.formData();
    const valid = validate(formFields(form), null);
    if (valid instanceof Response) return valid;
    const created = productsDb.add({
      ...valid.fields,
      description: null,
      image_url: await imageDataUrl(form.get('image')),
      stock_quantity: 0,
      created_at: new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00'),
      last_sold_at: null,
    });
    if (valid.initialStock > 0) {
      const user = authDb.userForToken(bearerToken(request));
      stockMovementsDb.record({
        product_id: created.id,
        user: { id: user?.id ?? 0, name: user?.name ?? '' },
        quantity: valid.initialStock,
        type: 'purchase',
        source: 'manual',
        invoice_id: null,
        purchase_invoice_id: null,
        note: 'رصيد افتتاحي',
        created_at: created.created_at,
      });
    }
    return ok(productJson(created), 'تمت الإضافة بنجاح.', 201);
  }),

  http.put(`${API}/products/:id`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const valid = validate(jsonFields(await request.json()), product);
    if (valid instanceof Response) return valid;
    const updated = applyUpdate(product, valid, null);
    return updated
      ? ok(productJson(updated), 'تم التعديل بنجاح.')
      : fail(404, 'product_not_found', NOT_FOUND);
  }),

  // Fake-only until BF-14: change the image with multipart `_method=PUT`.
  http.post(`${API}/products/:id`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const form = await request.formData();
    const valid = validate(formFields(form), product);
    if (valid instanceof Response) return valid;
    const updated = applyUpdate(product, valid, await imageDataUrl(form.get('image')));
    return updated
      ? ok(productJson(updated), 'تم التعديل بنجاح.')
      : fail(404, 'product_not_found', NOT_FOUND);
  }),

  http.delete(`${API}/products/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return productsDb.remove(idOf(params))
      ? ok(null, 'تم حذف المنتج بنجاح.')
      : fail(404, 'product_not_found', NOT_FOUND);
  }),
];
