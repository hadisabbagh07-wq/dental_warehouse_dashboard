import { authDb } from '../db/users';
import { bearerToken, fail } from './envelope';

export const UNAUTHENTICATED = 'انتهت الجلسة، سجّل الدخول مجدداً.';

/** 401 like Sanctum when the bearer token is missing or revoked; null when the caller may go on. */
export function requireUser(request: Request) {
  return authDb.userForToken(bearerToken(request)) === undefined
    ? fail(401, 'unauthenticated', UNAUTHENTICATED)
    : null;
}
