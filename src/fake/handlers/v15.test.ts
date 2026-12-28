import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { SIMULATE_REAL_API_KEY } from '@/app/capabilities';
import { authDb, fakeUsers } from '../db/users';
import { resetFakeDb } from '../reset';
import { handlers } from './index';

afterEach(() => {
  resetFakeDb();
  sessionStorage.removeItem(SIMULATE_REAL_API_KEY);
});

async function call(path: string) {
  const user = fakeUsers[0];
  if (!user) throw new Error('no fake user');
  const response = await getResponse(
    handlers,
    new Request(`http://api.test${path}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${authDb.issueToken(user)}` },
    }),
  );
  if (!response) throw new Error(`no handler for GET ${path}`);
  const text = await response.text();
  return { status: response.status, text, data: (JSON.parse(text) as { data: unknown }).data };
}

type Row = Record<string, unknown>;
const itemsOf = (data: unknown) => (data as { items: Row[] }).items;

describe('fake API: backend v15 items', () => {
  it('lists unpaid and partly paid final invoices with one comma list (BF-46)', async () => {
    const both = itemsOf(
      (await call('/invoices?status=final&payment_status=unpaid,partial&per_page=50')).data,
    );
    const unpaid = itemsOf((await call('/invoices?status=final&payment_status=unpaid&per_page=50')).data);
    const partial = itemsOf((await call('/invoices?status=final&payment_status=partial&per_page=50')).data);
    expect(unpaid.length).toBeGreaterThan(0);
    expect(partial.length).toBeGreaterThan(0);
    expect(both).toHaveLength(unpaid.length + partial.length);
    expect(new Set(both.map((row) => row['payment_status']))).toEqual(new Set(['unpaid', 'partial']));
  });

  it('counts "بحاجة لإكمال" on its own path: all = at least one reason, not the sum (BF-44)', async () => {
    const counts = (await call('/products/needs-completion/counts')).data as Record<string, number>;
    expect(Object.keys(counts).sort()).toEqual(
      [
        'all',
        'cost_missing',
        'general_subcategory',
        'missing_prices',
        'no_description',
        'no_images',
        'out_of_stock',
      ].sort(),
    );
    const any = (await call('/products?needs_completion=1&per_page=100')).data as {
      pagination: { total: number };
    };
    expect(counts['all']).toBe(any.pagination.total);
    // The list answer no longer carries the counts (v15 moved them to their own path).
    expect((await call('/products')).text).not.toContain('needs_completion_counts');
    // Same filters as the list.
    const lowStock = (await call('/products/needs-completion/counts?low_stock=1')).data as Record<
      string,
      number
    >;
    expect(lowStock['all']).toBeLessThanOrEqual(counts['all'] ?? 0);
  });

  it('sends each debt-age bucket share of all debts, 2 dp (BF-22), and none while simulating v14', async () => {
    const aging = (await call('/reports/debt-aging')).data as { buckets: Row[] };
    expect(aging.buckets.every((b) => 'share_percent' in b)).toBe(true);
    const text = (await call('/reports/debt-aging')).text;
    expect(text).toMatch(/"share_percent":\d+(\.\d{1,2})?[,}]/);
    sessionStorage.setItem(SIMULATE_REAL_API_KEY, '1');
    expect((await call('/reports/debt-aging')).text).not.toContain('share_percent');
  });

  it('sends exchange_rate.change_30d (BF-09), and none while simulating v14', async () => {
    const dashboard = (await call('/reports/dashboard?from=2026-12-01&to=2026-12-16')).text;
    // Fixed clock 16 Dec: 133 now, 127 in effect on 16 Nov.
    expect(dashboard).toContain('"change_30d":6');
    sessionStorage.setItem(SIMULATE_REAL_API_KEY, '1');
    expect((await call('/reports/dashboard?from=2026-12-01&to=2026-12-16')).text).not.toContain('change_30d');
  });
});
