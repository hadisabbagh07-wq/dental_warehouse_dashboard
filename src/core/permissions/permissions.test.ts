import { describe, expect, it } from 'vitest';
import { isSuperAdmin } from './index';

describe('isSuperAdmin', () => {
  it.each([
    [{ role: 'super_admin' }, true],
    [{ role: 'admin' }, false],
    [{ role: 'worker' }, false],
    [{ role: 'SUPER_ADMIN' }, false],
    [{ role: '' }, false],
    [null, false],
    [undefined, false],
  ])('%j → %s', (user, expected) => {
    expect(isSuperAdmin(user)).toBe(expected);
  });
});
