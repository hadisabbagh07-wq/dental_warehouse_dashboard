import { http, type HttpHandler } from 'msw';
import { isLowStock, productsDb } from '../db/products';
import { type FakeStockMovement, stockMovementsDb } from '../db/stock-movements';
import { authDb } from '../db/users';
import { addPair, FAKE_RATE, minorHalfUp, pairJson, usdToSyp, zeroPair } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

const RATE = FAKE_RATE;
const NOT_FOUND = 'المنتج غير موجود.';

const timestamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');

/** `StockMovement` (docs/api_contract.md §4, Postman v12). */
export function movementJson(row: FakeStockMovement) {
  const product = productsDb.find(row.product_id);
  return {
    id: row.id,
    product: { id: row.product_id, name: product?.name ?? '', stock_quantity: product?.stock_quantity ?? 0 },
    user: row.user,
    quantity: row.quantity,
    type: row.type,
    source: row.source,
    invoice_id: row.invoice_id,
    purchase_invoice_id: row.purchase_invoice_id,
    note: row.note,
    created_at: row.created_at,
  };
}

export const stockHandlers: HttpHandler[] = [
  http.get(`${API}/stock-movements`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const productId = Number.parseInt(params.get('product_id') ?? '', 10);
    const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    const list = stockMovementsDb.forProduct(Number.isNaN(productId) ? null : productId);
    return ok({
      items: list.slice((page - 1) * perPage, page * perPage).map(movementJson),
      pagination: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(list.length / perPage)),
        per_page: perPage,
        total: list.length,
      },
    });
  }),

  /** v12: `{ quantity, type: "purchase", note? }`; other types and negative quantities are BF-10. */
  http.post(`${API}/products/:id/stock`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const product = productsDb.find(Number(params['id']));
    if (!product) return fail(404, 'product_not_found', NOT_FOUND);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const errors: Record<string, string[]> = {};
    const quantity = body['quantity'];
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1)
      errors['quantity'] = ['الكمية يجب أن تكون عدداً صحيحاً أكبر من صفر.'];
    if (body['type'] !== 'purchase') errors['type'] = ['نوع الحركة غير صحيح.'];
    const note = body['note'];
    if (note !== undefined && note !== null && typeof note !== 'string')
      errors['note'] = ['الملاحظة يجب أن تكون نصاً.'];
    if (Object.keys(errors).length > 0 || typeof quantity !== 'number') {
      return fail(422, 'validation_failed', Object.values(errors)[0]?.[0] ?? 'البيانات غير صحيحة.', errors);
    }
    const user = authDb.userForToken(bearerToken(request));
    const movement = stockMovementsDb.record({
      product_id: product.id,
      user: { id: user?.id ?? 0, name: user?.name ?? '' },
      quantity,
      type: 'purchase',
      source: 'manual',
      invoice_id: null,
      purchase_invoice_id: null,
      note: typeof note === 'string' && note.trim() !== '' ? note.trim() : null,
      created_at: timestamp(),
    });
    return ok(movementJson(movement), 'تمت الإضافة بنجاح.', 201);
  }),

  http.get(`${API}/reports/inventory`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const products = productsDb.all();
    let atCost = zeroPair();
    let atFirst = zeroPair();
    let atSecond = zeroPair();
    const value = (usd: string, quantity: number) => {
      const usdCents = minorHalfUp(usd) * BigInt(quantity);
      return { usd: usdCents, syp: usdToSyp(minorHalfUp(usd), RATE) * BigInt(quantity) };
    };
    for (const p of products) {
      atCost = addPair(atCost, value(p.prices.cost, p.stock_quantity));
      atFirst = addPair(atFirst, value(p.prices.first, p.stock_quantity));
      atSecond = addPair(atSecond, value(p.prices.second, p.stock_quantity));
    }
    return ok({
      products_total: products.length,
      products_active: products.filter((p) => p.is_active).length,
      low_stock_count: products.filter((p) => isLowStock(p) && p.stock_quantity > 0).length,
      out_of_stock_count: products.filter((p) => p.stock_quantity <= 0).length,
      stock_value: {
        at_cost: pairJson(atCost),
        at_first_price: pairJson(atFirst),
        at_second_price: pairJson(atSecond),
      },
    });
  }),
];
