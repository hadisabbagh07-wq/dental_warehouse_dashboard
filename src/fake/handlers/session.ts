import { authDb } from '../db/users';
import { bearerToken, fail } from './envelope';

export const UNAUTHENTICATED = 'انتهت الجلسة، سجّل الدخول مجدداً.';
export const ACCOUNT_DISABLED = 'هذا الحساب موقوف، راجع المدير.';

/**
 * 401 like Sanctum when the bearer token is missing or revoked, 403 `account_disabled` when its
 * account was deactivated (v14); null when the caller may go on.
 */
export function requireUser(request: Request) {
  const token = bearerToken(request);
  if (authDb.disabledForToken(token)) return fail(403, 'account_disabled', ACCOUNT_DISABLED);
  return authDb.userForToken(token) === undefined ? fail(401, 'unauthenticated', UNAUTHENTICATED) : null;
}
