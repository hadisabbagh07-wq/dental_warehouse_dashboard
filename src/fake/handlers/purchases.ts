import { http, type HttpHandler } from 'msw';
import { toIsoDate } from '@/core/dates';
import { productsDb } from '../db/products';
import { type FakePurchase, type FakePurchaseLine, purchasesDb } from '../db/purchases';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb } from '../db/users';
import {
  addPair,
  FAKE_RATE,
  minorHalfUp,
  pairJson,
  raw,
  sypToUsdCents,
  toAmount,
  usdToSyp,
  zeroPair,
} from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

const RATE = FAKE_RATE;
const NOT_FOUND = 'العنصر المطلوب غير موجود.';
const STATUS_LABEL = { final: 'مُدخلة للمستودع', cancelled: 'ملغاة' } as const;
const PRICE = /^\d{1,9}(\.\d{1,4})?$/;

const timestamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
/** Today in Damascus, like the server and the form's default date (not UTC: they differ after 21:00 UTC). */
const today = () => toIsoDate(new Date());
const pairOf = (usdCents: bigint) => ({ usd: usdCents, syp: usdToSyp(usdCents, RATE) });

function lineJson(line: FakePurchaseLine) {
  const product = productsDb.find(line.product_id);
  const unit = pairOf(minorHalfUp(line.unit_cost));
  return {
    id: line.id,
    product_id: line.product_id,
    product_name: product?.name ?? '',
    product_code: product?.product_code ?? '',
    barcode: product?.barcode ?? null,
    quantity: line.quantity,
    stock_quantity_now: product?.stock_quantity ?? 0,
    unit_cost: pairJson(unit),
    line_total: pairJson({ usd: unit.usd * BigInt(line.quantity), syp: unit.syp * BigInt(line.quantity) }),
  };
}

/** `Purchase` (docs/api_contract.md §5); `items` only on show / create / cancel. */
function purchaseJson(row: FakePurchase, withItems: boolean) {
  let total = zeroPair();
  for (const line of row.lines) {
    const unit = pairOf(minorHalfUp(line.unit_cost));
    total = addPair(total, { usd: unit.usd * BigInt(line.quantity), syp: unit.syp * BigInt(line.quantity) });
  }
  return {
    id: row.id,
    purchase_number: row.purchase_number,
    status: row.status,
    status_label: STATUS_LABEL[row.status],
    supplier_name: row.supplier_name,
    supplier_invoice_number: row.supplier_invoice_number,
    purchased_at: row.purchased_at,
    currency: row.currency,
    exchange_rate: raw(RATE.toString()),
    items_count: row.lines.length,
    total_quantity: row.lines.reduce((sum, line) => sum + line.quantity, 0),
    total: pairJson(total),
    notes: row.notes,
    user: row.user,
    cancelled_by: row.cancelled_by,
    cancelled_at: row.cancelled_at,
    created_at: row.created_at,
    ...(withItems ? { items: row.lines.map(lineJson) } : {}),
  };
}

type Body = Record<string, unknown>;
const text = (value: unknown) =>
  typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';

/** Laravel-like validation of `POST /purchases` (errors keyed like `items.0.unit_cost`). */
function validate(body: Body) {
  const errors: Record<string, string[]> = {};
  const supplier = text(body['supplier_name']);
  if (supplier === '') errors['supplier_name'] = ['اسم المورد مطلوب.'];
  const date = text(body['purchased_at']) || today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors['purchased_at'] = ['تاريخ الشراء غير صحيح.'];
  else if (date > today()) errors['purchased_at'] = ['لا يمكن أن يكون تاريخ الشراء في المستقبل.'];
  const currency = body['currency'] === 'syp' ? 'syp' : 'usd';
  const items = Array.isArray(body['items']) ? (body['items'] as Body[]) : [];
  if (items.length === 0) errors['items'] = ['أضف منتجاً واحداً على الأقل.'];
  const toUsd = (value: string) => {
    const minor = minorHalfUp(value);
    return toAmount(currency === 'syp' ? sypToUsdCents(minor, RATE) : minor);
  };
  const lines = items.map((item, index) => {
    const at = (field: string) => `items.${String(index)}.${field}`;
    const product =
      item['product_id'] !== undefined
        ? productsDb.find(Number(item['product_id']))
        : (productsDb
            .all()
            .find((p) => p.barcode === text(item['barcode']) || p.product_code === text(item['barcode'])) ??
          null);
    if (!product) errors[at('product_id')] = ['المنتج غير موجود.'];
    const quantity = text(item['quantity']);
    if (!/^\d{1,6}$/.test(quantity) || Number(quantity) < 1)
      errors[at('quantity')] = ['الكمية يجب أن تكون أكبر من صفر.'];
    const price = (field: string, required: boolean) => {
      const value = text(item[field]);
      if (value === '') {
        if (required) errors[at(field)] = ['سعر الشراء مطلوب.'];
        return null;
      }
      if (!PRICE.test(value) || minorHalfUp(value) === 0n) {
        errors[at(field)] = ['السعر يجب أن يكون أكبر من صفر.'];
        return null;
      }
      return toUsd(value);
    };
    return {
      product,
      quantity: Number(quantity),
      unit_cost: price('unit_cost', true),
      first_price: price('first_price', false),
      second_price: price('second_price', false),
    };
  });
  if (Object.keys(errors).length > 0) {
    return fail(422, 'validation_failed', Object.values(errors)[0]?.[0] ?? 'البيانات غير صحيحة.', errors);
  }
  return {
    supplier,
    date,
    currency,
    invoiceNumber: text(body['supplier_invoice_number']) || null,
    notes: text(body['notes']) || null,
    updateCost: body['update_cost_price'] !== false,
    lines,
  } as const;
}

const userOf = (request: Request) => {
  const user = authDb.userForToken(bearerToken(request));
  return { id: user?.id ?? 0, name: user?.name ?? '' };
};

export const purchasesHandlers: HttpHandler[] = [
  http.get(`${API}/purchases`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    const supplier = params.get('supplier')?.trim() ?? '';
    const status = params.get('status') ?? '';
    const from = params.get('date_from') ?? '';
    const to = params.get('date_to') ?? '';
    const list = purchasesDb
      .all()
      .filter((row) => supplier === '' || row.supplier_name.includes(supplier))
      .filter((row) => status === '' || row.status === status)
      .filter((row) => from === '' || row.purchased_at >= from)
      .filter((row) => to === '' || row.purchased_at <= to);
    return ok({
      items: list.slice((page - 1) * perPage, page * perPage).map((row) => purchaseJson(row, false)),
      pagination: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(list.length / perPage)),
        per_page: perPage,
        total: list.length,
      },
    });
  }),

  http.get(`${API}/purchases/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const row = purchasesDb.find(Number(params['id']));
    return row ? ok(purchaseJson(row, true)) : fail(404, 'not_found', NOT_FOUND);
  }),

  http.post(`${API}/purchases`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const body = (await request.json().catch(() => ({}))) as Body;
    const valid = validate(body);
    if (valid instanceof Response) return valid;
    const user = userOf(request);
    const id = purchasesDb.nextId();
    const number = `PUR-202612-${String(id).padStart(5, '0')}`;
    let lineId = purchasesDb.nextLineId();
    const lines: FakePurchaseLine[] = [];
    for (const line of valid.lines) {
      const product = line.product;
      if (!product || line.unit_cost === null) continue;
      lines.push({
        id: lineId++,
        product_id: product.id,
        quantity: line.quantity,
        unit_cost: line.unit_cost,
        previous_cost: product.prices.cost,
      });
      productsDb.update(product.id, {
        prices: {
          cost: valid.updateCost ? line.unit_cost : product.prices.cost,
          first: line.first_price ?? product.prices.first,
          second: line.second_price ?? product.prices.second,
        },
      });
      stockMovementsDb.record({
        product_id: product.id,
        user,
        quantity: line.quantity,
        type: 'purchase',
        source: 'purchase',
        invoice_id: null,
        purchase_invoice_id: id,
        note: `فاتورة شراء ${number}`,
        created_at: timestamp(),
      });
    }
    const row: FakePurchase = {
      id,
      purchase_number: number,
      status: 'final',
      supplier_name: valid.supplier,
      supplier_invoice_number: valid.invoiceNumber,
      purchased_at: valid.date,
      currency: valid.currency,
      notes: valid.notes,
      user,
      cancelled_by: null,
      cancelled_at: null,
      created_at: timestamp(),
      lines,
    };
    purchasesDb.add(row);
    return ok(purchaseJson(row, true), 'تم إدخال فاتورة الشراء وزاد المخزون.', 201);
  }),

  http.post(`${API}/purchases/:id/cancel`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const user = authDb.userForToken(bearerToken(request));
    if (user?.role !== 'super_admin') {
      return fail(403, 'forbidden', 'ليس لديك صلاحية لتنفيذ هذا الإجراء.');
    }
    const row = purchasesDb.find(Number(params['id']));
    if (!row) return fail(404, 'not_found', NOT_FOUND);
    if (row.status === 'cancelled') {
      return fail(422, 'purchase_already_cancelled', 'فاتورة الشراء ملغاة من قبل.', {
        purchase: ['فاتورة الشراء ملغاة من قبل.'],
      });
    }
    for (const line of row.lines) {
      const product = productsDb.find(line.product_id);
      if (product && product.stock_quantity < line.quantity) {
        const message = `المخزون غير كافٍ للمنتج «${product.name}» (المتاح: ${String(product.stock_quantity)}).`;
        return fail(422, 'insufficient_stock', message, {
          quantity: [`المتاح: ${String(product.stock_quantity)}`],
        });
      }
    }
    const by = { id: user.id, name: user.name };
    for (const line of row.lines) {
      const product = productsDb.find(line.product_id);
      if (product?.prices.cost === line.unit_cost) {
        productsDb.update(line.product_id, {
          prices: { ...product.prices, cost: line.previous_cost },
        });
      }
      stockMovementsDb.record({
        product_id: line.product_id,
        user: by,
        quantity: -line.quantity,
        type: 'purchase',
        source: 'purchase',
        invoice_id: null,
        purchase_invoice_id: row.id,
        note: `إلغاء فاتورة شراء ${row.purchase_number}`,
        created_at: timestamp(),
      });
    }
    row.status = 'cancelled';
    row.cancelled_by = by;
    row.cancelled_at = timestamp();
    return ok(purchaseJson(row, true), 'تم إلغاء فاتورة الشراء ونقص المخزون.');
  }),
];
