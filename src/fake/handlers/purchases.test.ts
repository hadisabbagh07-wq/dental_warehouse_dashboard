import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb, fakeUsers } from '../db/users';
import { resetFakeDb } from '../reset';
import { handlers } from './index';

afterEach(resetFakeDb);

function call(method: string, path: string, body?: unknown, userIndex = 0) {
  const user = fakeUsers[userIndex];
  if (!user) throw new Error('no fake user');
  return getResponse(
    handlers,
    new Request(`http://api.test${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${authDb.issueToken(user)}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
}

/** In the warehouse = available + reserved (v17). */
const stockMatchesMovements = () =>
  productsDb.all().every(
    (p) =>
      stockMovementsDb.forProduct(p.id).reduce((sum, row) => sum + row.quantity, 0) ===
      // v17: what open drafts hold is not in the available stock.
      p.stock_quantity + (p.reserved_quantity ?? 0),
  );

describe('fake purchases API (v12 rules)', () => {
  it('seeds stock that matches the movements, purchases included', () => {
    expect(stockMatchesMovements()).toBe(true);
  });

  it('a purchase adds stock and sets the cost; cancelling removes it and restores the cost', async () => {
    const created = await call('POST', '/purchases', {
      supplier_name: 'مورد',
      currency: 'usd',
      items: [{ product_id: 1, quantity: 5, unit_cost: '31.00' }],
    });
    expect(created?.status).toBe(201);
    expect(productsDb.find(1)?.stock_quantity).toBe(11);
    expect(productsDb.find(1)?.prices.cost).toBe('31.00');
    expect((await call('POST', '/purchases/4/cancel', undefined, 1))?.status).toBe(403);
    expect((await call('POST', '/purchases/4/cancel'))?.status).toBe(200);
    expect(productsDb.find(1)?.stock_quantity).toBe(6);
    expect(productsDb.find(1)?.prices.cost).toBe('29.50');
    expect(stockMatchesMovements()).toBe(true);
    expect((await call('POST', '/purchases/4/cancel'))?.status).toBe(422);
  });

  it('refuses to cancel a partly sold purchase and changes nothing', async () => {
    productsDb.update(2, { stock_quantity: 50 });
    const response = await call('POST', '/purchases/1/cancel');
    expect(response?.status).toBe(422);
    const body = (await response?.json()) as { message: string; data: { error_code: string } };
    expect(body.data.error_code).toBe('insufficient_stock');
    expect(body.message).toBe('المخزون غير كافٍ للمنتج «باراسيتامول 500 ملغ» (المتاح: 50).');
    expect(productsDb.find(2)?.stock_quantity).toBe(50);
    expect(productsDb.find(3)?.stock_quantity).toBe(300);
    const details = (await (await call('GET', '/purchases/1'))?.json()) as { data: { status: string } };
    expect(details.data.status).toBe('final');
  });

  it('refuses zero prices, a future date and an unknown barcode', async () => {
    const response = await call('POST', '/purchases', {
      supplier_name: 'مورد',
      purchased_at: '2999-01-01',
      items: [
        { product_id: 1, quantity: 1, unit_cost: '0' },
        { barcode: 'NOPE', quantity: 1, unit_cost: '2' },
      ],
    });
    expect(response?.status).toBe(422);
    const body = (await response?.json()) as { data: { errors: Record<string, string[]> } };
    expect(Object.keys(body.data.errors).sort()).toEqual([
      'items.0.unit_cost',
      'items.1.product_id',
      'purchased_at',
    ]);
  });
});
