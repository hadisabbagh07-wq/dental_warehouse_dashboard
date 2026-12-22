import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { MAIN_CATEGORY_KEYS } from '@/core/pricing';
import { authDb, fakeUsers } from '../db/users';
import { cents } from '../money';
import { resetFakeDb } from '../reset';
import { handlers } from './index';

afterEach(resetFakeDb);

async function call(method: string, path: string, body?: unknown, userIndex = 0) {
  const user = fakeUsers[userIndex];
  if (!user) throw new Error('no fake user');
  const response = await getResponse(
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
  if (!response) throw new Error(`no handler for ${method} ${path}`);
  const text = await response.text();
  return {
    status: response.status,
    text,
    json: JSON.parse(text) as { message: string; data: unknown },
  };
}

interface Row {
  revenue: { usd: number };
  units_sold: number;
}
// JSON numbers with ≤ 4 decimals print back exactly; summed as bigint minor units like the fake.
const minor = (usd: number) => cents(String(usd));

describe('fake reports API (Phase 9)', () => {
  const period = 'from=2026-12-01&to=2026-12-16';

  it('splits the period sales over the six main categories (BF-41)', async () => {
    const { status, json } = await call('GET', `/reports/categories?${period}`);
    expect(status).toBe(200);
    const rows = json.data as (Row & { category_key: string })[];
    expect(rows.map((r) => r.category_key).sort()).toEqual([...MAIN_CATEGORY_KEYS].sort());
    const total = (await call('GET', `/reports/dashboard?${period}`)).json.data as { period: Row };
    // Test-only check that the fake's parts add up (the UI never adds amounts).
    expect(rows.reduce((sum, r) => sum + minor(r.revenue.usd), 0n)).toBe(minor(total.period.revenue.usd));
    expect(rows.reduce((sum, r) => sum + r.units_sold, 0)).toBe(total.period.units_sold);
  });

  it('lists the top customers up to the limit, biggest first', async () => {
    const rows = (await call('GET', `/reports/customers?${period}&limit=3`)).json.data as (Row & {
      customer_name: string;
    })[];
    expect(rows).toHaveLength(3);
    const [first, second] = rows;
    expect(minor(first?.revenue.usd ?? 0) >= minor(second?.revenue.usd ?? 0)).toBe(true);
    expect(first?.customer_name).not.toBe('');
  });
});
