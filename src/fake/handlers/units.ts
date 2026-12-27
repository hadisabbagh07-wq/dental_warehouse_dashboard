import { http, type HttpHandler } from 'msw';
import { productsDb } from '../db/products';
import { type FakeUnit, unitsDb } from '../db/units';
import { authDb } from '../db/users';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

/**
 * Proposed v15 units (Saleh 2026-12-27), fake-only: `GET /units` (all roles), `POST`/`PATCH`
 * (super admin) and our proposed `DELETE` (refused while a product uses the unit).
 */
const NOT_FOUND = 'الوحدة غير موجودة.';
const NAME_TAKEN = 'اسم الوحدة مستخدم من قبل.';
const NAME_REQUIRED = 'اسم الوحدة مطلوب.';
const IN_USE = 'لا يمكن حذف وحدة مستخدمة في منتجات. أوقفها بدل حذفها.';
const FORBIDDEN = 'هذا الإجراء للمدير العام فقط.';

const productsUsing = (unitId: number) =>
  productsDb.all().filter((p) => (p.units ?? []).some((u) => u.unit_id === unitId)).length;

const unitJson = (unit: FakeUnit) => ({ ...unit, products_count: productsUsing(unit.id) });

function superAdminOnly(request: Request) {
  const denied = requireUser(request);
  if (denied) return denied;
  return authDb.userForToken(bearerToken(request))?.role === 'super_admin'
    ? null
    : fail(403, 'forbidden', FORBIDDEN);
}

async function readName(request: Request, required: boolean) {
  const body = (await request.json().catch(() => ({}))) as { name?: unknown; is_active?: unknown };
  const name = typeof body.name === 'string' ? body.name.trim() : undefined;
  if (required && !name)
    return { error: fail(422, 'validation_error', NAME_REQUIRED, { name: [NAME_REQUIRED] }) };
  return { name, isActive: typeof body.is_active === 'boolean' ? body.is_active : undefined };
}

export const unitsHandlers: HttpHandler[] = [
  http.get(`${API}/units`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return ok(unitsDb.all().map(unitJson));
  }),

  http.post(`${API}/units`, async ({ request }) => {
    const denied = superAdminOnly(request);
    if (denied) return denied;
    const read = await readName(request, true);
    if ('error' in read) return read.error;
    const name = read.name ?? '';
    if (unitsDb.nameTaken(name)) return fail(422, 'validation_error', NAME_TAKEN, { name: [NAME_TAKEN] });
    return ok(unitJson(unitsDb.add(name)), 'تمت إضافة الوحدة.', 201);
  }),

  http.patch(`${API}/units/:id`, async ({ request, params }) => {
    const denied = superAdminOnly(request);
    if (denied) return denied;
    const id = Number(params['id']);
    if (!unitsDb.find(id)) return fail(404, 'not_found', NOT_FOUND);
    const read = await readName(request, false);
    if ('error' in read) return read.error;
    if (read.name !== undefined) {
      if (read.name === '') return fail(422, 'validation_error', NAME_REQUIRED, { name: [NAME_REQUIRED] });
      if (unitsDb.nameTaken(read.name, id)) {
        return fail(422, 'validation_error', NAME_TAKEN, { name: [NAME_TAKEN] });
      }
    }
    const unit = unitsDb.update(id, {
      ...(read.name !== undefined ? { name: read.name } : {}),
      ...(read.isActive !== undefined ? { is_active: read.isActive } : {}),
    });
    return unit ? ok(unitJson(unit), 'تم التعديل بنجاح.') : fail(404, 'not_found', NOT_FOUND);
  }),

  http.delete(`${API}/units/:id`, ({ request, params }) => {
    const denied = superAdminOnly(request);
    if (denied) return denied;
    const id = Number(params['id']);
    if (!unitsDb.find(id)) return fail(404, 'not_found', NOT_FOUND);
    if (productsUsing(id) > 0) return fail(422, 'unit_in_use', IN_USE, { unit: [IN_USE] });
    unitsDb.remove(id);
    return ok(null, 'تم الحذف بنجاح.');
  }),
];
