import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { authDb, fakeUsers } from '../db/users';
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
    json: JSON.parse(text) as { message: string; data: Record<string, unknown> },
  };
}

describe('fake users API (super admin only, v14)', () => {
  it('lists users only for the super admin', async () => {
    const list = await call('GET', '/users');
    expect((list.json.data['items'] as unknown[]).length).toBe(4);
    expect((await call('GET', '/users', undefined, 1)).status).toBe(403);
  });

  it('creates an admin or a worker only, with a unique email and a password', async () => {
    const bad = await call('POST', '/users', {
      name: 'x',
      email: 'admin@example.com',
      password: '1',
      role: 'super_admin',
    });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.json.data['errors'] as object).sort()).toEqual(['email', 'password', 'role']);
    const made = await call('POST', '/users', {
      name: 'باسل',
      email: 'worker3@example.com',
      password: 'password9',
      phone: '0933000009',
      role: 'worker',
    });
    expect(made.status).toBe(201);
    expect(made.json.data).toMatchObject({ id: 5, role_label: 'وركر (بائع)', is_active: true });
    const login = await call('POST', '/auth/login', { email: 'worker3@example.com', password: 'password9' });
    expect(login.status).toBe(200);
  });

  it('refuses to deactivate yourself or change your own role', async () => {
    const self = { name: 'المدير العام', email: 'superadmin@example.com', phone: '0933000001' };
    const off = await call('PUT', '/users/1', { ...self, role: 'super_admin', is_active: false });
    expect(off.status).toBe(422);
    expect(off.json.message).toBe('لا يمكنك إيقاف حسابك.');
    const demote = await call('PUT', '/users/1', { ...self, role: 'admin', is_active: true });
    expect(demote.json.data['errors']).toMatchObject({ role: ['لا يمكنك تغيير دورك.'] });
    // v14 PATCH: own account → 422 cannot_change_own_account.
    const patched = await call('PATCH', '/users/1', { is_active: false });
    expect(patched.status).toBe(422);
    expect(patched.json.data).toMatchObject({
      error_code: 'cannot_change_own_account',
      errors: { user: ['لا يمكنك تغيير دورك أو إيقاف حسابك بنفسك.'] },
    });
  });

  it('a deactivated user can’t sign in; a new password works once set', async () => {
    const worker = { name: 'لين (وركر)', email: 'worker2@example.com', phone: '0933000004', role: 'worker' };
    const lin = fakeUsers.find((row) => row.id === 4);
    if (!lin) throw new Error('no fake user 4');
    const phone = authDb.issueToken(lin);
    const off = await call('PATCH', '/users/4', { is_active: false });
    expect(off.status).toBe(200);
    expect(off.json.data).toMatchObject({ id: 4, is_active: false });
    // v14: a worker still signed in on a phone gets 403 account_disabled at the next request.
    const after = await getResponse(
      handlers,
      new Request('http://api.test/auth/me', {
        headers: { Accept: 'application/json', Authorization: `Bearer ${phone}` },
      }),
    );
    expect(after?.status).toBe(403);
    // v14: the right password on a deactivated account → 403 account_disabled.
    const disabled = await call('POST', '/auth/login', { email: worker.email, password: 'password' });
    expect(disabled.status).toBe(403);
    expect(disabled.json.data).toEqual({ error_code: 'account_disabled' });
    await call('PATCH', '/users/4', { is_active: true });
    const signedIn = authDb.issueToken(lin);
    expect((await call('PUT', '/users/4/password', { password: 'short' })).status).toBe(422);
    const reset = await call('PUT', '/users/4/password', { password: 'new-secret-1' });
    expect(reset.status).toBe(200);
    expect(reset.json.message).toBe('تم تغيير كلمة المرور، ولازم يسجّل دخول من جديد.');
    // v14: a new password signs the user out on every device.
    const stale = await getResponse(
      handlers,
      new Request('http://api.test/auth/me', {
        headers: { Accept: 'application/json', Authorization: `Bearer ${signedIn}` },
      }),
    );
    expect(stale?.status).toBe(401);
    expect((await call('POST', '/auth/login', { email: worker.email, password: 'password' })).status).toBe(
      401,
    );
    expect(
      (await call('POST', '/auth/login', { email: worker.email, password: 'new-secret-1' })).status,
    ).toBe(200);
  });
});
