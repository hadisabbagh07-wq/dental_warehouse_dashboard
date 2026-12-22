import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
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

async function json(response: Response | undefined): Promise<{ data: unknown; message: string }> {
  if (!response) throw new Error('no response');
  return (await response.json()) as { data: unknown; message: string };
}

describe('fake categories API (v12 rules)', () => {
  it('refuses to delete a main category or to move it under another one', async () => {
    expect((await call('DELETE', '/categories/1'))?.status).toBe(422);
    const moved = await call('PUT', '/categories/1', {
      name: 'بشري',
      parent_id: 2,
      sort_order: 1,
      is_active: true,
    });
    expect(moved?.status).toBe(422);
  });

  it('keeps two levels only: a subcategory cannot be the parent', async () => {
    const response = await call('POST', '/categories', { name: 'x', parent_id: 11 });
    expect(response?.status).toBe(422);
  });

  it('shows a renamed subcategory on its products', async () => {
    await call('PUT', '/categories/11', {
      name: 'حشوات ضوئية',
      parent_id: 3,
      description: null,
      sort_order: 1,
      is_active: true,
    });
    const product = await json(await call('GET', '/products/1'));
    expect(product.data).toMatchObject({
      category: { id: 11, name: 'حشوات ضوئية', parent: { key: 'dental' } },
    });
  });
});
