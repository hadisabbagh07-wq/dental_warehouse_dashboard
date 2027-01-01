import { http, type HttpHandler } from 'msw';
import { categoryById } from '../db/categories';
import { type FakeProduct, type FakeProductImage, isLowStock, productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { unitsDb } from '../db/units';
import { authDb } from '../db/users';
import { FAKE_RATE, minorHalfUp, pairJson, raw, sypToUsdCents, toAmount, usdToSyp } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { readUnits, unitRowsFromForm } from './product-units';
import { requireUser } from './session';

const RATE = FAKE_RATE;
const pairMinor = (usd: string) => {
  const usdCents = minorHalfUp(usd);
  return { usd: usdCents, syp: usdToSyp(usdCents, RATE) };
};
type Slot = 'first' | 'second' | 'cost';
const raw_ = (text: string | null | undefined) => (text === null || text === undefined ? null : raw(text));

/** v14: a SYP-priced product keeps its SYP as typed; USD follows the rate. */
function priceMinor(p: FakeProduct, slot: Slot) {
  if (p.price_currency === 'syp' && p.syp_prices) {
    const syp = minorHalfUp(p.syp_prices[slot]);
    return { usd: sypToUsdCents(syp, RATE), syp };
  }
  return pairMinor(p.prices[slot]);
}

/** v14 `min_prices`: price × (100 − percent) / 100, half-up (fake server maths). */
function minPrice(p: FakeProduct, slot: 'first' | 'second') {
  return minOf(
    priceMinor(p, slot),
    p.max_discount?.[slot] ?? null,
    p.price_currency === 'syp' && !!p.syp_prices,
  );
}

function minOf(price: { usd: bigint; syp: bigint }, percent: string | null, sypExact: boolean) {
  if (percent === null) return null;
  const keep = 10_000n - minorHalfUp(percent); // percent × 100
  const cut = (minor: bigint) => (minor * keep + 5_000n) / 10_000n;
  // v14: SYP follows USD rounded to 10, except a product priced in SYP (its SYP stays exact).
  const usd = cut(price.usd);
  const syp = sypExact ? cut(price.syp) : usdToSyp(usd, RATE);
  return pairJson({ usd, syp });
}

const times = (pair: { usd: bigint; syp: bigint }, factor: number) => {
  const usd = pair.usd * BigInt(factor);
  return { usd, syp: usdToSyp(usd, RATE) };
};

/** v15 `Product.units`: the base unit carries the product's own prices, barcode and limits. */
function unitsJson(p: FakeProduct) {
  return (p.units ?? []).map((u, index) => {
    const name = unitsDb.find(u.unit_id)?.name ?? '';
    if (u.is_base) {
      return {
        id: u.id,
        unit_id: u.unit_id,
        name,
        factor: 1,
        is_base: true,
        prices: {
          cost: pairJson(priceMinor(p, 'cost')),
          first: pairJson(priceMinor(p, 'first')),
          second: pairJson(priceMinor(p, 'second')),
        },
        barcode: p.barcode,
        first_max_discount_percent: raw_(p.max_discount?.first),
        second_max_discount_percent: raw_(p.max_discount?.second),
        min_prices: { first: minPrice(p, 'first'), second: minPrice(p, 'second') },
        missing_prices: (['first', 'second'] as const).filter((tier) => unknown(p.prices[tier])),
        sort_order: 0,
      };
    }
    const prices = u.prices ?? { first: '0', second: '0' };
    const pair = (tier: 'first' | 'second') => pairMinor(prices[tier]);
    return {
      id: u.id,
      unit_id: u.unit_id,
      name,
      factor: u.factor,
      is_base: false,
      // v15: a unit's cost = the product's (base) cost × factor, on the server.
      prices: {
        cost: pairJson(times(priceMinor(p, 'cost'), u.factor)),
        first: pairJson(pair('first')),
        second: pairJson(pair('second')),
      },
      barcode: u.barcode ?? null,
      first_max_discount_percent: raw_(u.max_discount?.first),
      second_max_discount_percent: raw_(u.max_discount?.second),
      // v15: a unit's null percent = the product's own percent.
      min_prices: {
        first: minOf(pair('first'), u.max_discount?.first ?? p.max_discount?.first ?? null, false),
        second: minOf(pair('second'), u.max_discount?.second ?? p.max_discount?.second ?? null, false),
      },
      missing_prices: (['first', 'second'] as const).filter((tier) => unknown(prices[tier])),
      sort_order: index,
    };
  });
}

/** v15 `stock_breakdown`: the base quantity in the biggest units first (43 → 4 علب + 3 قطع). */
export function stockBreakdown(p: Pick<FakeProduct, 'units' | 'stock_quantity'>) {
  const units = [...(p.units ?? [])].sort((a, b) => b.factor - a.factor);
  if (units.length === 0) return [];
  let left = p.stock_quantity;
  const parts: { name: string; qty: number }[] = [];
  for (const u of units) {
    const qty = Math.floor(left / u.factor);
    left -= qty * u.factor;
    if (qty > 0) parts.push({ name: unitsDb.find(u.unit_id)?.name ?? '', qty });
  }
  return parts;
}

/** The product's category with its current names (categories can be renamed or moved). */
export const liveCategory = (p: Pick<FakeProduct, 'category'>) => categoryById(p.category.id) ?? p.category;

const mainKeyOf = (category: ReturnType<typeof liveCategory>) => category.parent?.key ?? category.key;
const unknown = (usd: string) => minorHalfUp(usd) === 0n;

/** v14 photos; a product from before PR D has at most its `image_url`. */
export function imagesOf(p: FakeProduct): FakeProductImage[] {
  return (
    p.images ?? (p.image_url === null ? [] : [{ id: 900_000 + p.id, url: p.image_url, is_primary: true }])
  );
}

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
    images: imagesOf(p).map((image, index) => ({ ...image, sort_order: index })),
    category_key: mainKeyOf(category),
    category,
    price_currency: p.price_currency ?? 'usd',
    prices: {
      first: pairJson(priceMinor(p, 'first')),
      second: pairJson(priceMinor(p, 'second')),
      cost: pairJson(priceMinor(p, 'cost')),
    },
    // v14: an unknown price is 0 and listed here.
    missing_prices: (['first', 'second'] as const).filter((tier) => unknown(p.prices[tier])),
    cost_missing: unknown(p.prices.cost),
    first_max_discount_percent: raw_(p.max_discount?.first),
    second_max_discount_percent: raw_(p.max_discount?.second),
    min_prices: { first: minPrice(p, 'first'), second: minPrice(p, 'second') },
    stock_quantity: p.stock_quantity,
    reserved_quantity: p.reserved_quantity ?? 0,
    min_stock_alert: p.min_stock_alert,
    is_low_stock: isLowStock(p),
    is_active: p.is_active,
    created_at: p.created_at,
    units: unitsJson(p),
    stock_breakdown: stockBreakdown(p),
    recognition_texts: p.recognition_texts ?? [],
  };
}

/**
 * v16 `recognition_texts` of a request: spaces cleaned, repeats dropped (any letter case), then up
 * to 5 texts of 2–100 characters without " | ". `null` = none; undefined when it was not sent.
 */
function readTexts(value: unknown): { texts: string[] } | { errors: Record<string, string[]> } | undefined {
  if (value === undefined) return undefined;
  const errors: Record<string, string[]> = {};
  const texts: string[] = [];
  (Array.isArray(value) ? value : []).forEach((sent, index) => {
    const text = String(sent).trim().replace(/\s+/g, ' ');
    if (text.length < 2 || text.length > 100)
      errors[`recognition_texts.${String(index)}`] = ['النص من 2 إلى 100 حرف.'];
    else if (text.includes(' | '))
      errors[`recognition_texts.${String(index)}`] = ['الرمز | ممنوع بين فراغين.'];
    else if (!texts.some((other) => other.toLowerCase() === text.toLowerCase())) texts.push(text);
  });
  if (texts.length > 5) errors['recognition_texts'] = ['5 نصوص على الأكثر.'];
  return Object.keys(errors).length > 0 ? { errors } : { texts };
}

/** `recognition_texts[]=…` multipart fields. */
function textsFromForm(form: FormData): string[] | undefined {
  const texts: string[] = [];
  form.forEach((value, key) => {
    if (/^recognition_texts\[\d*\]$/.test(key) && typeof value === 'string') texts.push(value);
  });
  return texts.length === 0 ? undefined : texts;
}

/** v16: an edit answers `warnings`: each text it sent that another active product uses too. */
function editedJson(p: FakeProduct, sent: readonly string[]) {
  const warnings = sent.flatMap((text) => {
    const others = productsDb
      .all()
      .filter(
        (o) =>
          o.id !== p.id &&
          o.is_active &&
          (o.recognition_texts ?? []).some((t) => t.toLowerCase() === text.toLowerCase()),
      );
    const [first] = others;
    if (!first) return [];
    return [
      {
        code: 'recognition_text_shared',
        field: 'recognition_texts',
        text,
        message: `النص «${text}» موجود أيضاً على المنتج «${first.name}».`,
        products_count: others.length,
        products: others.slice(0, 5).map(({ id, name, product_code }) => ({ id, name, product_code })),
      },
    ];
  });
  return { ...productJson(p), warnings };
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
    // The server converts SYP to USD at the current rate (fake: FAKE_RATE).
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

const MAX_IMAGES = 6;
const TOO_MANY_IMAGES = 'المنتج ياخد 6 صور بالأكتر.';
let nextImageId = 1_000;

/** Saves the photos; `image_url` follows the primary one. */
function saveImages(product: FakeProduct, images: FakeProductImage[]) {
  return productsDb.update(product.id, { images, image_url: images.find((i) => i.is_primary)?.url ?? null });
}

/** New photos go after the current ones; the first photo of a product becomes primary. */
async function addImages(product: FakeProduct, files: FormDataEntryValue[]): Promise<Response | null> {
  const urls: string[] = [];
  for (const file of files) {
    const url = await imageDataUrl(file);
    if (url !== null) urls.push(url);
  }
  if (urls.length === 0) return null;
  const current = imagesOf(product);
  if (current.length + urls.length > MAX_IMAGES) {
    return fail(422, 'too_many_images', TOO_MANY_IMAGES, { images: [TOO_MANY_IMAGES] });
  }
  const added = urls.map((url, index) => ({
    id: nextImageId++,
    url,
    is_primary: current.length === 0 && index === 0,
  }));
  saveImages(product, [...current, ...added]);
  return null;
}

type PatchFields = Record<string, string | null>;

/** PATCH body: strings, numbers and booleans as text; `null` kept (clears / no limit). */
function patchFields(body: unknown): PatchFields {
  const fields: PatchFields = {};
  if (typeof body === 'object' && body !== null) {
    for (const [key, value] of Object.entries(body)) {
      if (value === null) fields[key] = null;
      else if (typeof value === 'string' || typeof value === 'number') fields[key] = String(value);
      else if (typeof value === 'boolean') fields[key] = value ? '1' : '0';
    }
  }
  return fields;
}

const PERCENT = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;

/** `PATCH /products/{id}` (v14): only the fields sent change. */
function patchProduct(
  product: FakeProduct,
  fields: PatchFields,
  image: string | null,
  texts?: unknown,
): Response {
  const errors: Record<string, string[]> = {};
  const has = (key: string) => key in fields;
  const text = (key: string) => fields[key]?.trim() ?? '';
  const changes: Partial<FakeProduct> = {};
  const sent = readTexts(texts);
  if (sent && 'errors' in sent) Object.assign(errors, sent.errors);
  else if (sent) changes.recognition_texts = sent.texts;
  if (has('name')) {
    if (text('name') === '') errors['name'] = ['اسم المنتج مطلوب.'];
    else changes.name = text('name');
  }
  if (has('manufacturer')) changes.manufacturer = text('manufacturer') === '' ? null : text('manufacturer');
  if (has('barcode')) changes.barcode = text('barcode') === '' ? null : text('barcode');
  if (has('description')) changes.description = text('description') === '' ? null : text('description');
  if (has('product_code')) {
    if (productsDb.codeTaken(text('product_code'), product.id))
      errors['product_code'] = ['رمز المنتج مستخدم من قبل.'];
    else if (text('product_code') !== '') changes.product_code = text('product_code');
  }
  if (has('category_id')) {
    const category = categoryById(Number.parseInt(text('category_id'), 10));
    if (!category) errors['category_id'] = ['اختر فئة المنتج.'];
    else changes.category = category;
  }
  if (has('min_stock_alert')) {
    if (!WHOLE.test(text('min_stock_alert'))) errors['min_stock_alert'] = ['أدخل عدداً صحيحاً.'];
    else changes.min_stock_alert = Number.parseInt(text('min_stock_alert'), 10);
  }
  if (has('is_active')) changes.is_active = text('is_active') === '1' || text('is_active') === 'true';
  const discount = {
    first: product.max_discount?.first ?? null,
    second: product.max_discount?.second ?? null,
  };
  for (const slot of ['first', 'second'] as const) {
    const key = `${slot}_max_discount_percent`;
    if (!has(key)) continue;
    const value = fields[key] ?? null;
    if (value !== null && !PERCENT.test(value.trim())) errors[key] = ['أقصى خصم لازم يكون بين 0 و 100.'];
    else discount[slot] = value === null ? null : value.trim();
  }
  changes.max_discount = discount;

  // Prices: typed in `price_currency` (the new one, or the product's own); 0 = not known yet.
  const from = product.price_currency ?? 'usd';
  const currency =
    fields['price_currency'] === 'syp' || (fields['price_currency'] === undefined && from === 'syp')
      ? 'syp'
      : 'usd';
  const shown = (slot: Slot) => priceMinor(product, slot);
  const usd = { ...product.prices };
  const syp = {
    first: toAmount(shown('first').syp),
    second: toAmount(shown('second').syp),
    cost: toAmount(shown('cost').syp),
  };
  for (const slot of ['first', 'second', 'cost'] as const) {
    const key = `${slot}_price`;
    if (!has(key)) continue;
    const value = fields[key] === null ? '0' : text(key);
    if (!PRICE.test(value)) {
      errors[key] = ['السعر يجب أن يكون رقماً موجباً.'];
      continue;
    }
    if (currency === 'syp') syp[slot] = value;
    else usd[slot] = toAmount(minorHalfUp(value));
  }
  if (Object.keys(errors).length > 0) {
    return fail(422, 'validation_failed', Object.values(errors)[0]?.[0] ?? INVALID, errors);
  }
  if (currency === 'syp') {
    changes.syp_prices = syp;
    changes.prices = {
      first: toAmount(sypToUsdCents(minorHalfUp(syp.first), RATE)),
      second: toAmount(sypToUsdCents(minorHalfUp(syp.second), RATE)),
      cost: toAmount(sypToUsdCents(minorHalfUp(syp.cost), RATE)),
    };
  } else {
    changes.prices = usd;
  }
  changes.price_currency = currency;
  if (image !== null) changes.image_url = image;
  const updated = productsDb.update(product.id, changes);
  return updated
    ? ok(editedJson(updated, sent && 'texts' in sent ? sent.texts : []), 'تم التعديل بنجاح.')
    : fail(404, 'product_not_found', NOT_FOUND);
}

const NEEDS_REASONS = [
  'missing_prices',
  'cost_missing',
  'no_images',
  'no_description',
  'out_of_stock',
  'general_subcategory',
] as const;
type NeedsReason = (typeof NEEDS_REASONS)[number];

/** BF-44 target (fake-only): why a product "بحاجة لإكمال". The server decides; the UI only shows. */
function needsOf(p: FakeProduct): NeedsReason[] {
  const json = productJson(p);
  const category = liveCategory(p);
  const reasons: NeedsReason[] = [];
  if (json.missing_prices.length > 0) reasons.push('missing_prices');
  if (json.cost_missing) reasons.push('cost_missing');
  if (json.images.length === 0) reasons.push('no_images');
  if ((p.description ?? '').trim() === '') reasons.push('no_description');
  if (p.stock_quantity <= 0) reasons.push('out_of_stock');
  // Saleh (2026-12-24): a subcategory whose name ends with "عام".
  if (category.parent !== null && category.name.trim().endsWith('عام')) reasons.push('general_subcategory');
  return reasons;
}

/** v16: every word of the search is in the texts; symbols count as spaces, letter case doesn't. */
function textsMatch(texts: readonly string[], search: string): boolean {
  const words = (text: string) =>
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word !== '');
  const all = words(texts.join(' ')).join(' ');
  const wanted = words(search);
  return wanted.length > 0 && wanted.every((word) => all.includes(word));
}

/** `GET /products` list filters (all but the page and "بحاجة لإكمال"). */
function filteredProducts(params: URLSearchParams) {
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
    list = list.filter(
      (p) =>
        [p.name, p.product_code, p.barcode ?? '', p.manufacturer ?? ''].some((field) =>
          field.includes(search),
        ) || textsMatch(p.recognition_texts ?? [], search),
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
  return list;
}

export const productsHandlers: HttpHandler[] = [
  // v15 (BF-44): counts over the same filters; `all` = at least one reason, not the sum.
  http.get(`${API}/products/needs-completion/counts`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const list = filteredProducts(new URL(request.url).searchParams);
    const needs = list.map(needsOf);
    return ok(
      Object.fromEntries([
        ['all', needs.filter((why) => why.length > 0).length],
        ...NEEDS_REASONS.map((reason) => [reason, needs.filter((why) => why.includes(reason)).length]),
      ]),
    );
  }),
  http.get(`${API}/products`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    let list = filteredProducts(params);
    // v15 (BF-44): the "بحاجة لإكمال" filter.
    if (params.get('needs_completion') === '1') {
      const reason = NEEDS_REASONS.find((value) => value === params.get('reason'));
      list = list.filter((p) => {
        const why = needsOf(p);
        return reason === undefined ? why.length > 0 : why.includes(reason);
      });
    }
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
    // v15 §7 units.
    const rows = unitRowsFromForm(form);
    const read =
      rows === undefined
        ? { units: [] }
        : readUnits(rows, form.get('price_currency') === 'syp' ? 'syp' : 'usd', null);
    if ('errors' in read)
      return fail(422, 'validation_failed', Object.values(read.errors)[0]?.[0] ?? INVALID, read.errors);
    const sent = readTexts(textsFromForm(form));
    if (sent && 'errors' in sent)
      return fail(422, 'validation_failed', Object.values(sent.errors)[0]?.[0] ?? INVALID, sent.errors);
    const created = productsDb.add({
      ...valid.fields,
      ...(sent ? { recognition_texts: sent.texts } : {}),
      ...(read.units.length > 0 ? { units: read.units } : {}),
      description: null,
      image_url: null,
      stock_quantity: 0,
      created_at: new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00'),
      last_sold_at: null,
    });
    const refused = await addImages(created, [...form.getAll('images[]'), ...form.getAll('image')]);
    if (refused) {
      productsDb.remove(created.id);
      return refused;
    }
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

  // v14 bulk move: before `/products/:id`, which would match "bulk".
  http.patch(`${API}/products/bulk`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const body = (await request.json()) as { product_ids?: unknown; category_id?: unknown };
    const ids = Array.isArray(body.product_ids)
      ? body.product_ids.filter((id) => typeof id === 'number')
      : [];
    const category = typeof body.category_id === 'number' ? categoryById(body.category_id) : null;
    if (!category)
      return fail(422, 'validation_failed', 'اختر فئة المنتج.', { category_id: ['اختر فئة المنتج.'] });
    if (ids.length === 0 || ids.length > 2000) {
      const message = 'اختار من 1 لـ 2000 منتج.';
      return fail(422, 'validation_failed', message, { product_ids: [message] });
    }
    const products = ids.map((id) => productsDb.find(id));
    // All or none.
    if (products.some((p) => p === null)) {
      const message = 'في منتجات مو موجودة، وما انتقل شي.';
      return fail(422, 'validation_failed', message, { product_ids: [message] });
    }
    for (const id of ids) productsDb.update(id, { category });
    return ok(
      { updated_count: ids.length, category: { id: category.id, name: category.name } },
      'تم التعديل بنجاح.',
    );
  }),

  http.patch(`${API}/products/:id`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const body: unknown = await request.json();
    const texts = (body as { recognition_texts?: unknown } | null)?.recognition_texts;
    // v15 §7 units: the whole list, prices in price_currency (or the product's own).
    if (typeof body === 'object' && body !== null && 'units' in body) {
      const sent = (body as { price_currency?: unknown }).price_currency;
      const currency =
        sent === 'syp' || (sent === undefined && product.price_currency === 'syp') ? 'syp' : 'usd';
      const read = readUnits(body.units, currency, product);
      if ('errors' in read)
        return fail(422, 'validation_failed', Object.values(read.errors)[0]?.[0] ?? INVALID, read.errors);
      const before = product.units ?? [];
      productsDb.update(product.id, { units: read.units });
      const response = patchProduct(productsDb.find(product.id) ?? product, patchFields(body), null, texts);
      // All or nothing: a refused patch keeps the old units.
      if (response.status !== 200) productsDb.update(product.id, { units: before });
      return response;
    }
    return patchProduct(product, patchFields(body), null, texts);
  }),

  // Photos (v14, PR D): order and primary; all ids in `order`.
  http.patch(`${API}/products/:id/images`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const body = (await request.json()) as { order?: unknown; primary_id?: unknown };
    let images = imagesOf(product);
    if (body.order !== undefined) {
      const order = Array.isArray(body.order) ? body.order : [];
      const ids = images.map((i) => i.id);
      if (order.length !== ids.length || !ids.every((id) => order.includes(id))) {
        const message = 'لازم تبعت أرقام كل صور المنتج بالترتيب الجديد.';
        return fail(422, 'validation_failed', message, { order: [message] });
      }
      images = order.map((id) => images.find((i) => i.id === id)).filter((i) => i !== undefined);
    }
    if (body.primary_id !== undefined) {
      if (!images.some((i) => i.id === body.primary_id)) return fail(404, 'not_found', 'الصورة غير موجودة.');
      images = images.map((i) => ({ ...i, is_primary: i.id === body.primary_id }));
    }
    const updated = saveImages(product, images);
    return updated
      ? ok(productJson(updated), 'تم التعديل بنجاح.')
      : fail(404, 'product_not_found', NOT_FOUND);
  }),

  http.delete(`${API}/products/:id/images/:image`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const imageId = Number.parseInt(String(params['image']), 10);
    const images = imagesOf(product);
    const removed = images.find((i) => i.id === imageId);
    if (!removed) return fail(404, 'not_found', 'الصورة غير موجودة.');
    const rest = images.filter((i) => i.id !== imageId);
    // The next photo becomes primary.
    const first = rest[0];
    if (removed.is_primary && first) rest[0] = { ...first, is_primary: true };
    const updated = saveImages(product, rest);
    return updated ? ok(productJson(updated), 'تم حذف الصورة.') : fail(404, 'product_not_found', NOT_FOUND);
  }),

  // Multipart edit: `_method=PATCH` adds `images[]` (v14) and changes the fields sent.
  http.post(`${API}/products/:id`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(idOf(params));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const form = await request.formData();
    if (form.get('_method') === 'PATCH') {
      const fields: PatchFields = {};
      form.forEach((value, key) => {
        if (typeof value === 'string' && key !== '_method') fields[key] = value === '' ? null : value;
      });
      const refused = await addImages(product, [...form.getAll('images[]'), ...form.getAll('image')]);
      if (refused) return refused;
      return patchProduct(product, fields, null);
    }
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
