import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { parseJsonExact } from '@/core/api/exact-json';
import { productSchema } from '@/features/products/api/schemas';
import { unitListSchema } from '@/features/units/api/schemas';
import { productsDb } from '../db/products';
import { authDb, fakeUsers } from '../db/users';
import { resetFakeDb } from '../reset';
import { handlers } from './index';
import { stockBreakdown } from './products';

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

/** Parses like the app's client: exact decimals from the JSON text. */
async function json(response: Response | undefined): Promise<{ data: unknown }> {
  if (!response) throw new Error('no response');
  return parseJsonExact(await response.text()) as { data: unknown };
}

describe('fake units API (proposed v15)', () => {
  it('lists units for every role and lets only the super admin change them', async () => {
    const admin = fakeUsers.findIndex((u) => u.role === 'admin');
    const list = await call('GET', '/units', undefined, admin);
    expect(list?.status).toBe(200);
    const units = unitListSchema.parse((await json(list)).data);
    expect(units.map((u) => u.name)).toEqual(['قطعة', 'علبة', 'كرتونة', 'شريط', 'زوج', 'ظرف']);
    expect((await call('POST', '/units', { name: 'كيس' }, admin))?.status).toBe(403);
    expect((await call('POST', '/units', { name: 'كيس' }))?.status).toBe(201);
  });

  it('refuses an empty or taken name; there is no delete (v15)', async () => {
    expect((await call('POST', '/units', { name: '  ' }))?.status).toBe(422);
    expect((await call('POST', '/units', { name: 'علبة' }))?.status).toBe(422);
    expect(await call('DELETE', '/units/6')).toBeUndefined();
  });

  it('sends product units (v15 shape, unit cost from the server) and the stock breakdown', async () => {
    const product = productSchema.parse((await json(await call('GET', '/products/2'))).data);
    expect(product.units.map((u) => [u.name, u.factor, u.is_base])).toEqual([
      ['شريط', 1, true],
      ['علبة', 10, false],
      ['كرتونة', 500, false],
    ]);
    const box = product.units[1];
    expect(box?.prices.first.usd).toBe('11.50');
    expect(box?.barcode).toBe('6291000020010');
    expect(product.units[2]?.missing_prices).toEqual(['second']);
    // v15: a unit's cost = the base cost × factor, from the server.
    expect(box?.prices.cost).toBeDefined();
    expect(product.stock_breakdown).toEqual([
      { name: 'كرتونة', qty: 1 },
      { name: 'علبة', qty: 4 },
    ]);
    const plain = productSchema.parse((await json(await call('GET', '/products/1'))).data);
    expect(plain.units).toEqual([]);
    expect(plain.stock_breakdown).toEqual([]);
  });

  it('breaks stock down greedily, biggest factor first, skipping zero parts', () => {
    const product = productsDb.find(2);
    if (!product) throw new Error('no product 2');
    expect(stockBreakdown({ ...product, stock_quantity: 1003 })).toEqual([
      { name: 'كرتونة', qty: 2 },
      { name: 'شريط', qty: 3 },
    ]);
    expect(stockBreakdown({ ...product, stock_quantity: 0 })).toEqual([]);
  });

  it("replaces a product's units on PATCH, all or nothing, and refuses a bad factor or a repeat", async () => {
    const bad = await call('PATCH', '/products/1', {
      units: [
        { unit_id: 1, factor: 1, is_base: true },
        { unit_id: 1, factor: 1, is_base: false },
      ],
    });
    expect(bad?.status).toBe(422);
    const errors = ((await json(bad)).data as { errors: Record<string, string[]> }).errors;
    expect(Object.keys(errors).sort()).toEqual(['units.1.factor', 'units.1.unit_id']);
    const okay = await call('PATCH', '/products/1', {
      price_currency: 'usd',
      units: [
        { unit_id: 1, factor: 1, is_base: true },
        { unit_id: 2, factor: 12, is_base: false, first_price: '60', second_price: '' },
      ],
    });
    expect(okay?.status).toBe(200);
    const product = productSchema.parse((await json(okay)).data);
    expect(product.units.map((u) => [u.name, u.factor])).toEqual([
      ['قطعة', 1],
      ['علبة', 12],
    ]);
    expect(product.units[1]?.missing_prices).toEqual(['second']);
    const cleared = productSchema.parse((await json(await call('PATCH', '/products/1', { units: [] }))).data);
    expect(cleared.units).toEqual([]);
    // A refused patch keeps the old units.
    await call('PATCH', '/products/2', { units: [], name: '' });
    expect(productsDb.find(2)?.units).toHaveLength(3);
  });

  it('v15: refuses a repeated factor, and keeps a unit price that was left out', async () => {
    const repeated = await call('PATCH', '/products/2', {
      units: [
        { unit_id: 4, factor: 1, is_base: true },
        { unit_id: 2, factor: 10, is_base: false },
        { unit_id: 3, factor: 10, is_base: false },
      ],
    });
    expect(repeated?.status).toBe(422);
    const kept = productSchema.parse(
      (
        await json(
          await call('PATCH', '/products/2', {
            units: [
              { unit_id: 4, factor: 1, is_base: true },
              { unit_id: 2, factor: 10, is_base: false, second_price: '15' },
            ],
          }),
        )
      ).data,
    );
    expect(kept.units[1]?.prices.first.usd).toBe('11.50');
    expect(kept.units[1]?.prices.second.usd).toBe('15.00');
  });
});
