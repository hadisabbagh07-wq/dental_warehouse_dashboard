import { delay, http, HttpResponse, type HttpHandler } from 'msw';
import { authDb, SLOW_LOGIN_EMAIL, UNREACHABLE_LOGIN_EMAIL, usersDb } from '../db/users';
import { API, bearerToken, fail, ok } from './envelope';
import { ACCOUNT_DISABLED, requireUser, UNAUTHENTICATED } from './session';

export const authHandlers: HttpHandler[] = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (email === SLOW_LOGIN_EMAIL) await delay('infinite');
    if (email === UNREACHABLE_LOGIN_EMAIL) return HttpResponse.error();
    if (authDb.isThrottled()) {
      return fail(429, 'too_many_requests', 'طلبات كثيرة جداً، انتظر قليلاً ثم حاول مجدداً.');
    }
    const errors: Record<string, string[]> = {};
    if (email === '') errors['email'] = ['البريد الإلكتروني مطلوب.'];
    if (password === '') errors['password'] = ['كلمة المرور مطلوبة.'];
    const [first] = Object.values(errors);
    if (first?.[0] !== undefined) return fail(422, 'validation_failed', first[0], errors);

    const user = authDb.findByEmail(email);
    if (!user || password !== usersDb.passwordOf(user)) {
      authDb.failedAttempt();
      return fail(401, 'invalid_credentials', 'بيانات الدخول غير صحيحة.');
    }
    // v14: a deactivated account gets its own refusal.
    if (!user.is_active) return fail(403, 'account_disabled', ACCOUNT_DISABLED);
    return ok({ token: authDb.issueToken(user), token_type: 'Bearer', user }, 'تم تسجيل الدخول بنجاح.');
  }),

  http.get(`${API}/auth/me`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return ok(authDb.userForToken(bearerToken(request)));
  }),

  http.post(`${API}/auth/logout`, ({ request }) => {
    const token = bearerToken(request);
    if (authDb.userForToken(token) === undefined || token === null) {
      return fail(401, 'unauthenticated', UNAUTHENTICATED);
    }
    authDb.revoke(token);
    return ok(null, 'تم تسجيل الخروج.');
  }),
];
