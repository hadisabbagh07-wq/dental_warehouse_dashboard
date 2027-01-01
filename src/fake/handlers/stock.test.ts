import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb, fakeUsers } from '../db/users';
import { resetFakeDb } from '../reset';
import { handlers } from './index';

afterEach(resetFakeDb);

function call(method: string, path: string, body?: unknown) {
  const user = fakeUsers[0];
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

describe('fake stock API (v12 rules)', () => {
  it('v17: available stock + reserved = the sum of the movements, for every product', () => {
    for (const product of productsDb.all()) {
      const sum = stockMovementsDb.forProduct(product.id).reduce((total, row) => total + row.quantity, 0);
      expect(sum).toBe(product.stock_quantity + (product.reserved_quantity ?? 0));
    }
  });

  it('only adds stock: type purchase and a positive whole quantity', async () => {
    expect((await call('POST', '/products/1/stock', { quantity: -2, type: 'purchase' }))?.status).toBe(422);
    expect((await call('POST', '/products/1/stock', { quantity: 2, type: 'damage' }))?.status).toBe(422);
    const added = await call('POST', '/products/1/stock', { quantity: 2, type: 'purchase', note: 'جرد' });
    expect(added?.status).toBe(201);
    expect(productsDb.find(1)?.stock_quantity).toBe(8);
  });
});
