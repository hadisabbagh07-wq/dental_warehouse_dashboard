import { http, type HttpHandler } from 'msw';
import { customersDb, type FakeCustomer, PRICE_TIER_LABEL } from '../db/customers';
import { invoicesDb } from '../db/invoices';
import { authDb } from '../db/users';
import { accountOf, allPayments, paymentEntityJson, timestamp } from '../ledger';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

/** Customers (docs/api_contract.md §6), v12 shape. No customer type; `price_tier` is v12's, ignored by the UI. */
const NOT_FOUND = 'الزبون غير موجود.';
const FORBIDDEN = 'ليس لديك صلاحية لتنفيذ هذا الإجراء.';
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const optional = (value: unknown) => text(value) || null;
const canManage = (request: Request) => {
  const role = authDb.userForToken(bearerToken(request))?.role;
  return role === 'super_admin' || role === 'admin';
};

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

export function customerJson(customer: FakeCustomer) {
  return {
    id: customer.id,
    name: customer.name,
    shop_name: customer.shop_name,
    // v12 sends these; the dashboard neither shows nor sends them (no price from the customer).
    price_tier: customer.price_tier,
    price_tier_label: PRICE_TIER_LABEL[customer.price_tier],
    phone: customer.phone,
    address: customer.address,
    notes: customer.notes,
    created_at: customer.created_at,
  };
}

/** List item: the customer plus its debt (BF-37, fake-only). */
const listItemJson = (customer: FakeCustomer) => ({
  ...customerJson(customer),
  debt: accountOf(customer.id).json.outstanding_debt,
});

type Body = Record<string, unknown>;
const readBody = async (request: Request) => (await request.json().catch(() => ({}))) as Body;

function validate(body: Body) {
  const errors: Record<string, string[]> = {};
  if (text(body['name']) === '') errors['name'] = ['اسم الزبون مطلوب.'];
  if ('price_tier' in body && body['price_tier'] !== 'first' && body['price_tier'] !== 'second') {
    errors['price_tier'] = ['فئة السعر لازم تكون: first أو second.'];
  }
  if (text(body['phone']).length > 30) errors['phone'] = ['رقم الهاتف طويل جداً.'];
  const first = Object.values(errors)[0]?.[0];
  return first === undefined ? null : fail(422, 'validation_failed', first, errors);
}

function fields(body: Body, current?: FakeCustomer) {
  const tier = body['price_tier'];
  return {
    name: text(body['name']),
    price_tier: tier === 'first' || tier === 'second' ? tier : (current?.price_tier ?? 'first'),
    shop_name: optional(body['shop_name']),
    phone: text(body['phone']),
    address: optional(body['address']),
    notes: optional(body['notes']),
  };
}

export const customersHandlers: HttpHandler[] = [
  http.get(`${API}/customers`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const search = params.get('search')?.trim() ?? '';
    const hasDebt = params.get('has_debt') ?? '';
    const list = customersDb
      .all()
      .filter(
        (c) =>
          search === '' ||
          c.name.includes(search) ||
          (c.shop_name ?? '').includes(search) ||
          c.phone.includes(search),
      )
      .filter((c) => {
        if (hasDebt === '') return true;
        const owes = accountOf(c.id).outstandingUsd > 0n;
        return hasDebt === '1' ? owes : !owes;
      });
    const page = paged(request, list);
    return ok({ ...page, items: page.items.map(listItemJson) });
  }),

  http.get(`${API}/customers/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const customer = customersDb.find(Number(params['id']));
    return customer ? ok(customerJson(customer)) : fail(404, 'not_found', NOT_FOUND);
  }),

  http.post(`${API}/customers`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const body = await readBody(request);
    const invalid = validate(body);
    if (invalid) return invalid;
    const customer = customersDb.create(fields(body), timestamp());
    return ok(customerJson(customer), 'تمت الإضافة بنجاح.', 201);
  }),

  http.put(`${API}/customers/:id`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    if (!canManage(request)) return fail(403, 'forbidden', FORBIDDEN);
    const customer = customersDb.find(Number(params['id']));
    if (!customer) return fail(404, 'not_found', NOT_FOUND);
    const body = await readBody(request);
    const invalid = validate(body);
    if (invalid) return invalid;
    Object.assign(customer, fields(body, customer));
    return ok(customerJson(customer), 'تم التعديل بنجاح.');
  }),

  // A customer with invoices is kept (BF-38: v12 shows no refusal example).
  http.delete(`${API}/customers/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    if (!canManage(request)) return fail(403, 'forbidden', FORBIDDEN);
    const customer = customersDb.find(Number(params['id']));
    if (!customer) return fail(404, 'not_found', NOT_FOUND);
    const count = invoicesDb.all().filter((invoice) => invoice.customer_id === customer.id).length;
    if (count > 0)
      return fail(422, 'validation_failed', `لا يمكن حذف زبون له فواتير (${String(count)}).`, {
        customer: [`لا يمكن حذف زبون له فواتير (${String(count)}).`],
      });
    customersDb.remove(customer.id);
    return ok(null, 'تم الحذف بنجاح.');
  }),

  http.get(`${API}/customers/:id/account`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const customer = customersDb.find(Number(params['id']));
    if (!customer) return fail(404, 'not_found', NOT_FOUND);
    return ok({
      customer: {
        id: customer.id,
        name: customer.name,
        shop_name: customer.shop_name,
        price_tier: customer.price_tier,
        phone: customer.phone,
      },
      ...accountOf(customer.id).json,
    });
  }),

  http.get(`${API}/customers/:id/payments`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const customer = customersDb.find(Number(params['id']));
    if (!customer) return fail(404, 'not_found', NOT_FOUND);
    const list = allPayments()
      .filter(({ holders }) => holders[0]?.customer_id === customer.id)
      .map(({ payment, holders }) => paymentEntityJson(payment, holders));
    return ok(paged(request, list));
  }),
];
