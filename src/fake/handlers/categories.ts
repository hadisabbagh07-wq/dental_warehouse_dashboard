import { priceNames } from '@/core/pricing';
import { http, type HttpHandler } from 'msw';
import { categoriesDb, type FakeCategoryRow } from '../db/categories';
import { productsDb } from '../db/products';
import { API, fail, ok } from './envelope';
import { liveCategory } from './products';
import { requireUser } from './session';

const HAS_PRODUCTS = 'لا يمكن حذف فئة فيها منتجات، انقل المنتجات لفئة ثانية أولاً.';
const NOT_FOUND = 'العنصر المطلوب غير موجود.';
const INVALID = 'البيانات المدخلة غير صحيحة.';
const WHOLE = /^\d{1,9}$/;

const countIn = (id: number) =>
  productsDb.all().filter((p) => {
    const category = liveCategory(p);
    return category.id === id || category.parent?.id === id;
  }).length;

/** v14 labels of a main category row: its own, else the key table (the six seeded ones). */
export function labelsOf(main: FakeCategoryRow) {
  const names = priceNames(main.key);
  return {
    first_price_label: main.first_price_label ?? names.first,
    second_price_label: main.second_price_label ?? names.second,
  };
}

function categoryJson(row: FakeCategoryRow, withChildren: boolean): Record<string, unknown> {
  const parent = row.parent_id === null ? null : categoriesDb.find(row.parent_id);
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    type: row.parent_id === null ? 'category' : 'subcategory',
    parent_id: row.parent_id,
    parent: parent ? { id: parent.id, key: parent.key, name: parent.name } : null,
    description: row.description,
    // v14: a subcategory carries its main category's price names.
    ...labelsOf(parent ?? row),
    sort_order: row.sort_order,
    is_active: row.is_active,
    products_count: countIn(row.id),
    ...(withChildren
      ? { subcategories: categoriesDb.childrenOf(row.id).map((sub) => categoryJson(sub, false)) }
      : {}),
    created_at: row.created_at,
  };
}

type Body = Record<string, unknown>;

/** Laravel-like validation of a category body (Arabic messages, 422 `validation_failed`). */
function validate(body: Body, existing: FakeCategoryRow | null) {
  const errors: Record<string, string[]> = {};
  const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
  if (name === '') errors['name'] = ['اسم الفئة مطلوب.'];
  else if (name.length > 255) errors['name'] = ['اسم الفئة طويل جداً.'];
  const description = body['description'];
  if (description !== undefined && description !== null && typeof description !== 'string')
    errors['description'] = ['الوصف يجب أن يكون نصاً.'];
  const sort = body['sort_order'];
  const sortText = typeof sort === 'number' ? String(sort) : typeof sort === 'string' ? sort : '';
  if (sort !== undefined && sort !== null && !WHOLE.test(sortText))
    errors['sort_order'] = ['الترتيب يجب أن يكون عدداً صحيحاً.'];
  const active = body['is_active'];
  if (active !== undefined && typeof active !== 'boolean') errors['is_active'] = ['قيمة الحالة غير صحيحة.'];

  // Two levels only; a base category (with a key) never moves under another one.
  let parentId: number | null = existing?.parent_id ?? null;
  if (body['parent_id'] !== undefined && body['parent_id'] !== null) {
    const parent = categoriesDb.find(Number(body['parent_id']));
    const movesBase = (existing?.key ?? null) !== null;
    if (parent?.parent_id !== null || parent.id === existing?.id || movesBase)
      errors['parent_id'] = ['الفئة الرئيسية غير صحيحة.'];
    else parentId = parent.id;
  }
  // v14: a main category needs both price names (create), and keeps them when they are not sent.
  const isMain = parentId === null;
  const label = (key: 'first_price_label' | 'second_price_label', message: string) => {
    const value = body[key];
    if (!isMain || value === undefined) return undefined;
    const text = typeof value === 'string' ? value.trim() : '';
    if (text === '') errors[key] = [message];
    return text;
  };
  const first = label('first_price_label', 'اكتب اسم السعر الأول.');
  const second = label('second_price_label', 'اكتب اسم السعر الثاني كمان.');
  if (isMain && existing === null) {
    if (first === undefined) errors['first_price_label'] = ['اكتب اسم السعر الأول.'];
    if (second === undefined) errors['second_price_label'] = ['اكتب اسم السعر الثاني كمان.'];
  }
  if (Object.keys(errors).length > 0) {
    return fail(422, 'validation_failed', Object.values(errors)[0]?.[0] ?? INVALID, errors);
  }
  return {
    name,
    parent_id: parentId,
    ...(first === undefined ? {} : { first_price_label: first }),
    ...(second === undefined ? {} : { second_price_label: second }),
    ...(description === undefined
      ? {}
      : {
          description:
            typeof description === 'string' && description.trim() !== '' ? description.trim() : null,
        }),
    ...(sort === undefined || sort === null ? {} : { sort_order: Number.parseInt(sortText, 10) }),
    ...(typeof active === 'boolean' ? { is_active: active } : {}),
  };
}

async function readBody(request: Request): Promise<Body> {
  try {
    const body: unknown = await request.json();
    return typeof body === 'object' && body !== null ? (body as Body) : {};
  } catch {
    return {};
  }
}

/** Categories (docs/api_contract.md §3, Postman v12): tree, create, update, delete. */
export const categoriesHandlers: HttpHandler[] = [
  http.get(`${API}/categories`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const parent = params.get('parent_id');
    if (parent !== null && parent !== '0') {
      return ok(categoriesDb.childrenOf(Number(parent)).map((row) => categoryJson(row, false)));
    }
    const tree = params.get('tree') === '1';
    return ok(categoriesDb.mains().map((row) => categoryJson(row, tree)));
  }),

  http.get(`${API}/categories/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const row = categoriesDb.find(Number(params['id']));
    return row ? ok(categoryJson(row, true)) : fail(404, 'not_found', NOT_FOUND);
  }),

  http.post(`${API}/categories`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const valid = validate(await readBody(request), null);
    if (valid instanceof Response) return valid;
    const row: FakeCategoryRow = {
      id: categoriesDb.nextId(),
      key: null,
      name: valid.name,
      parent_id: valid.parent_id,
      description: valid.description ?? null,
      sort_order: valid.sort_order ?? 0,
      is_active: valid.is_active ?? true,
      created_at: '2026-12-16T07:00:00+00:00',
      ...(valid.first_price_label === undefined ? {} : { first_price_label: valid.first_price_label }),
      ...(valid.second_price_label === undefined ? {} : { second_price_label: valid.second_price_label }),
    };
    categoriesDb.add(row);
    return ok(categoryJson(row, true), 'تمت الإضافة بنجاح.', 201);
  }),

  http.put(`${API}/categories/:id`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const existing = categoriesDb.find(Number(params['id']));
    if (!existing) return fail(404, 'not_found', NOT_FOUND);
    const valid = validate(await readBody(request), existing);
    if (valid instanceof Response) return valid;
    categoriesDb.update(existing.id, valid);
    const row = categoriesDb.find(existing.id) ?? existing;
    return ok(categoryJson(row, true), 'تم التعديل بنجاح.');
  }),

  http.delete(`${API}/categories/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const row = categoriesDb.find(Number(params['id']));
    if (!row) return fail(404, 'not_found', NOT_FOUND);
    // v14: any category (main too) may go once it has no subcategories and no products.
    if (countIn(row.id) > 0 || categoriesDb.childrenOf(row.id).length > 0) {
      return fail(422, 'category_not_empty', HAS_PRODUCTS, { category: [HAS_PRODUCTS] });
    }
    categoriesDb.remove(row.id);
    return ok(null, 'تم الحذف بنجاح.');
  }),
];
