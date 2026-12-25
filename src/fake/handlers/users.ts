import { http, type HttpHandler } from 'msw';
import { authDb, type FakeUser, ROLE_LABEL, usersDb } from '../db/users';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

/** Users (docs/api_contract.md §10), super admin only. Password reset is fake-only (BF-20). */
const FORBIDDEN = 'ليس لديك صلاحية لتنفيذ هذا الإجراء.';
const OWN_ACCOUNT = 'لا يمكنك تغيير دورك أو إيقاف حسابك بنفسك.';
const NOT_FOUND = 'المستخدم غير موجود.';
const ROLES = ['admin', 'worker'] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const userOf = (request: Request) => authDb.userForToken(bearerToken(request));
const json = ({ id, name, email, phone, role, role_label, is_active }: FakeUser) => ({
  id,
  name,
  email,
  phone,
  role,
  role_label,
  is_active,
});

function paged<T>(request: Request, list: T[]) {
  const params = new URL(request.url).searchParams;
  const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  return {
    items: list.slice((page - 1) * perPage, page * perPage),
    pagination: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(list.length / perPage)),
      per_page: perPage,
      total: list.length,
    },
  };
}

/** The super admin, or the refusal to send back. */
function guard(request: Request): Response | FakeUser {
  const denied = requireUser(request);
  if (denied) return denied;
  const user = userOf(request);
  if (user?.role !== 'super_admin') return fail(403, 'forbidden', FORBIDDEN);
  return user;
}

const target = (params: Record<string, unknown>) => usersDb.find(Number(params['id']));

/** Laravel-style checks of a user body; `editing` is the user being changed (email may stay). */
function validate(body: Record<string, unknown>, editing: FakeUser | null) {
  const errors: Record<string, string[]> = {};
  const email = text(body['email']).toLowerCase();
  if (text(body['name']) === '') errors['name'] = ['الاسم مطلوب.'];
  if (email === '') errors['email'] = ['البريد الإلكتروني مطلوب.'];
  else if (!EMAIL.test(email)) errors['email'] = ['البريد الإلكتروني غير صالح.'];
  else if (usersDb.all().some((user) => user.email === email && user.id !== editing?.id))
    errors['email'] = ['البريد الإلكتروني مستخدم من قبل.'];
  if (!/^\+?\d{0,30}$/.test(text(body['phone']))) errors['phone'] = ['رقم الهاتف غير صالح.'];
  const role = text(body['role']);
  // The super admin's own role is not on offer; the others are admin or worker.
  const sameSuperAdmin = editing?.role === 'super_admin' && role === 'super_admin';
  if (!sameSuperAdmin && !(ROLES as readonly string[]).includes(role)) errors['role'] = ['الدور غير صالح.'];
  return { errors, email, role };
}

const refuse = (errors: Record<string, string[]>) => {
  const first = Object.values(errors)[0]?.[0];
  return first === undefined ? null : fail(422, 'validation_failed', first, errors);
};

export const usersHandlers: HttpHandler[] = [
  http.get(`${API}/users`, ({ request }) => {
    const me = guard(request);
    if (me instanceof Response) return me;
    return ok(paged(request, usersDb.all().map(json)));
  }),

  http.get(`${API}/users/:id`, ({ request, params }) => {
    const me = guard(request);
    if (me instanceof Response) return me;
    const user = target(params);
    return user ? ok(json(user)) : fail(404, 'not_found', NOT_FOUND);
  }),

  http.post(`${API}/users`, async ({ request }) => {
    const me = guard(request);
    if (me instanceof Response) return me;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { errors, email, role } = validate(body, null);
    const password = typeof body['password'] === 'string' ? body['password'] : '';
    if (password.length < 8) errors['password'] = ['كلمة المرور 8 أحرف على الأقل.'];
    const refused = refuse(errors);
    if (refused) return refused;
    const user = usersDb.create(
      {
        name: text(body['name']),
        email,
        phone: text(body['phone']),
        role,
        role_label: ROLE_LABEL[role] ?? role,
        is_active: true,
      },
      password,
    );
    return ok(json(user), 'تمت الإضافة بنجاح.', 201);
  }),

  http.put(`${API}/users/:id`, async ({ request, params }) => {
    const me = guard(request);
    if (me instanceof Response) return me;
    const user = target(params);
    if (!user) return fail(404, 'not_found', NOT_FOUND);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const { errors, email, role } = validate(body, user);
    if (typeof body['is_active'] !== 'boolean') errors['is_active'] = ['حالة الحساب مطلوبة.'];
    // Target rule (BF-39): nobody locks themselves out or changes their own role.
    if (user.id === me.id && body['is_active'] === false) errors['is_active'] = ['لا يمكنك إيقاف حسابك.'];
    if (user.id === me.id && role !== user.role) errors['role'] = ['لا يمكنك تغيير دورك.'];
    const refused = refuse(errors);
    if (refused) return refused;
    Object.assign(user, {
      name: text(body['name']),
      email,
      phone: text(body['phone']),
      role,
      role_label: ROLE_LABEL[role] ?? role,
      is_active: body['is_active'] === true,
    });
    return ok(json(user), 'تم التعديل بنجاح.');
  }),

  // v14: deactivate / activate only. Signs the user out everywhere (their tokens answer 403
  // account_disabled); own account → 422 cannot_change_own_account.
  http.patch(`${API}/users/:id`, async ({ request, params }) => {
    const me = guard(request);
    if (me instanceof Response) return me;
    const user = target(params);
    if (!user) return fail(404, 'not_found', NOT_FOUND);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (typeof body['is_active'] !== 'boolean')
      return fail(422, 'validation_failed', 'حالة الحساب مطلوبة.', { is_active: ['حالة الحساب مطلوبة.'] });
    if (user.id === me.id)
      return fail(422, 'cannot_change_own_account', OWN_ACCOUNT, { user: [OWN_ACCOUNT] });
    user.is_active = body['is_active'];
    return ok(json(user), 'تم التعديل بنجاح.');
  }),

  // v14 (BF-20 done): the super admin sets a new password; the user is signed out everywhere.
  http.put(`${API}/users/:id/password`, async ({ request, params }) => {
    const me = guard(request);
    if (me instanceof Response) return me;
    const user = target(params);
    if (!user) return fail(404, 'not_found', NOT_FOUND);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const password = typeof body['password'] === 'string' ? body['password'] : '';
    if (password.length < 8)
      return fail(422, 'validation_failed', 'كلمة المرور 8 أحرف على الأقل.', {
        password: ['كلمة المرور 8 أحرف على الأقل.'],
      });
    usersDb.setPassword(user.id, password);
    return ok(json(user), 'تم تغيير كلمة المرور، ولازم يسجّل دخول من جديد.');
  }),
];
