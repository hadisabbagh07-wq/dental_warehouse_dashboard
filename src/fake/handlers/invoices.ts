import { http, type HttpHandler } from 'msw';
import { customerById, fakeCustomers, PRICE_TIER_LABEL } from '../db/customers';
import { type FakeInvoice, type FakeInvoiceLine, type FakeInvoicePayment, invoicesDb } from '../db/invoices';
import { productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb, fakeUsers } from '../db/users';
import { cents, minorHalfUp, pairJson, raw, sypToUsdCents, toAmount, usdToSyp, zeroPair } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

/** Sale invoices (docs/api_contract.md §7–8). Every amount and status is decided here, never in the UI. */
const RATE = 13_000n;
const NOT_FOUND = 'العنصر المطلوب غير موجود.';
const FORBIDDEN = 'ليس لديك صلاحية لتنفيذ هذا الإجراء.';
const EDIT_FORBIDDEN = 'تعديل الفاتورة بعد إنهائها للسوبر أدمن بس.';
const DONE = 'تمت العملية بنجاح.';
const EDITED = 'تم تعديل الفاتورة.';
const STATUS_LABEL = { final: 'نهائية', replaced: 'مستبدلة بفاتورة جديدة', cancelled: 'ملغاة' } as const;
const REISSUE_LABEL = { return: 'مرتجع', settlement: 'تسوية' } as const;
const PRICE = /^\d{1,9}(\.\d{1,4})?$/;
const DAY_MS = 86_400_000;

const timestamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
const pairOf = (usdCents: bigint) => ({ usd: usdCents, syp: usdToSyp(usdCents, RATE) });
const times = (usdText: string, quantity: number) => pairOf(cents(usdText) * BigInt(quantity));
const pounds = (sypMinor: bigint) => (sypMinor / 100n).toString();
const plain = (minor: bigint) => toAmount(minor).replace(/\.00$/, '');

const userOf = (request: Request) => authDb.userForToken(bearerToken(request));
const isSuperAdmin = (request: Request) => userOf(request)?.role === 'super_admin';
const person = (id: number) => {
  const user = fakeUsers.find((row) => row.id === id);
  return { id, name: user?.name ?? '' };
};

function totalsOf(invoice: FakeInvoice) {
  let real = zeroPair();
  let adjusted = zeroPair();
  for (const line of invoice.lines) {
    const r = times(line.real_unit, line.quantity);
    const a = times(line.adjusted_unit, line.quantity);
    real = { usd: real.usd + r.usd, syp: real.syp + r.syp };
    adjusted = { usd: adjusted.usd + a.usd, syp: adjusted.syp + a.syp };
  }
  return { real, adjusted };
}

const activePayments = (invoice: FakeInvoice) => invoice.payments.filter((payment) => !payment.is_voided);

function paymentOf(invoice: FakeInvoice) {
  const { adjusted } = totalsOf(invoice);
  const paidUsd = activePayments(invoice).reduce((sum, payment) => sum + cents(payment.usd), 0n);
  const paid = paidUsd >= adjusted.usd ? adjusted : pairOf(paidUsd);
  const due = { usd: adjusted.usd - paid.usd, syp: adjusted.syp - paid.syp };
  const status = due.usd === 0n && adjusted.usd > 0n ? 'paid' : paid.usd === 0n ? 'unpaid' : 'partial';
  const overdue =
    invoice.status === 'final' &&
    due.usd > 0n &&
    invoice.due_date !== null &&
    invoice.due_date < timestamp().slice(0, 10);
  return {
    status,
    paid: pairJson(paid),
    due: pairJson(due),
    summary: `دفع ${plain(paid.usd)} من ${plain(adjusted.usd)} $ (${pounds(paid.syp)} من ${pounds(adjusted.syp)} ل.س)`,
    due_date: invoice.due_date,
    is_overdue: overdue,
    dueUsd: due.usd,
  };
}

function lineJson(line: FakeInvoiceLine, superAdmin: boolean) {
  return {
    id: line.id,
    product_id: line.product_id,
    product_name: line.product_name,
    quantity: line.quantity,
    returned_quantity: line.returned_quantity,
    returnable_quantity: line.quantity - line.returned_quantity,
    ...(superAdmin
      ? {
          real_unit_price: pairJson(pairOf(cents(line.real_unit))),
          real_line_total: pairJson(times(line.real_unit, line.quantity)),
        }
      : {}),
    adjusted_unit_price: pairJson(pairOf(cents(line.adjusted_unit))),
    adjusted_line_total: pairJson(times(line.adjusted_unit, line.quantity)),
    // Target fields: handoff [10] (per-line price tier) and [8] (main category key on lines).
    price_tier: line.price_tier,
    category_key: line.category_key,
  };
}

function paymentJson(payment: FakeInvoicePayment) {
  const value = pairOf(cents(payment.usd));
  return {
    payment_id: payment.id,
    amount: pairJson(value),
    currency: payment.currency,
    original_amount: raw(payment.currency === 'usd' ? payment.usd : pounds(value.syp)),
    method: payment.method,
    paid_at: payment.paid_at,
    is_voided: payment.is_voided,
  };
}

const ref = (id: number | null) => {
  const invoice = id === null ? null : invoicesDb.find(id);
  return invoice ? { id: invoice.id, invoice_number: invoice.invoice_number } : null;
};

/** `Invoice` (show / actions) or `InvoiceSummary` (list: no items, payments or reissue links). */
export function invoiceJson(invoice: FakeInvoice, superAdmin: boolean, full: boolean) {
  const customer = customerById(invoice.customer_id);
  const { real, adjusted } = totalsOf(invoice);
  const { status, paid, due, summary, due_date, is_overdue } = paymentOf(invoice);
  const payment = { status, paid, due, summary, due_date, is_overdue };
  const deadline = new Date(Date.parse(invoice.finalized_at) + 30 * DAY_MS);
  const returned = invoicesDb
    .returnsOf(invoice.id)
    .flatMap((row) => row.items)
    .reduce((sum, item) => {
      const line = invoice.lines.find((l) => l.id === item.line_id);
      return line ? sum + cents(line.adjusted_unit) * BigInt(item.quantity) : sum;
    }, 0n);
  const reason = invoice.reissue.reason;
  return {
    id: invoice.id,
    invoice_number: invoice.invoice_number,
    status: invoice.status,
    status_label: STATUS_LABEL[invoice.status],
    price_tier: invoice.price_tier,
    price_tier_label: PRICE_TIER_LABEL[invoice.price_tier],
    exchange_rate: raw(RATE.toString()),
    customer: customer
      ? {
          id: customer.id,
          name: customer.name,
          shop_name: customer.shop_name,
          price_tier: customer.price_tier,
          price_tier_label: PRICE_TIER_LABEL[customer.price_tier],
          phone: customer.phone,
        }
      : null,
    seller: person(invoice.seller_id),
    totals: { ...(superAdmin ? { real: pairJson(real) } : {}), adjusted: pairJson(adjusted) },
    payment,
    returns: {
      window_days: 30,
      deadline: deadline.toISOString().slice(0, 10) + 'T23:59:59+00:00',
      is_window_open: invoice.status === 'final' && Date.now() <= deadline.getTime(),
      returned: pairJson(pairOf(returned)),
    },
    reissue: {
      reason,
      reason_label: reason === null ? null : REISSUE_LABEL[reason],
      ...(full
        ? { replaces: ref(invoice.reissue.replaces), replaced_by: ref(invoice.reissue.replaced_by) }
        : {}),
    },
    notes: invoice.notes,
    ...(full
      ? {
          items: invoice.lines.map((line) => lineJson(line, superAdmin)),
          payments: invoice.payments.map(paymentJson),
        }
      : {}),
    finalized_at: invoice.finalized_at,
    created_at: invoice.finalized_at,
  };
}

type Body = Record<string, unknown>;
const text = (value: unknown) =>
  typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
const readBody = async (request: Request) => (await request.json().catch(() => ({}))) as Body;
const reasonMissing = (body: Body) =>
  text(body['reason']) === ''
    ? fail(422, 'validation_failed', 'اكتب سبب التعديل.', { reason: ['سبب التعديل مطلوب.'] })
    : null;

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

/** Super admin, an existing final invoice: the common guard of every edit. */
function editable(request: Request, id: unknown): FakeInvoice | Response {
  const denied = requireUser(request);
  if (denied) return denied;
  const invoice = invoicesDb.find(Number(id));
  if (!invoice) return fail(404, 'not_found', NOT_FOUND);
  if (!isSuperAdmin(request)) return fail(403, 'invoice_edit_forbidden', EDIT_FORBIDDEN);
  if (invoice.status !== 'final')
    return fail(422, 'validation_failed', 'لا يمكن تعديل فاتورة ملغاة أو مستبدلة.');
  return invoice;
}

function moveStock(
  request: Request,
  invoice: FakeInvoice,
  productId: number,
  quantity: number,
  note: string,
) {
  if (quantity === 0) return;
  const user = userOf(request);
  stockMovementsDb.record({
    product_id: productId,
    user: { id: user?.id ?? 0, name: user?.name ?? '' },
    quantity,
    type: 'sale',
    source: 'invoice',
    invoice_id: invoice.id,
    purchase_invoice_id: null,
    note: `${note} ${invoice.invoice_number}`,
    created_at: timestamp(),
  });
}

const insufficient = (name: string, available: number) =>
  fail(422, 'insufficient_stock', `المخزون غير كافٍ للمنتج «${name}» (المتاح: ${String(available)}).`, {
    quantity: [`المتاح: ${String(available)}`],
  });

const saved = (request: Request, invoice: FakeInvoice, message = EDITED) =>
  ok(invoiceJson(invoice, isSuperAdmin(request), true), message);

export const invoicesHandlers: HttpHandler[] = [
  http.get(`${API}/invoices`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const search = params.get('search')?.trim().toUpperCase() ?? '';
    const customer = params.get('customer_name')?.trim() ?? '';
    const seller = params.get('seller_id') ?? '';
    const status = params.get('status') ?? '';
    // BF-04 (fake-only): date range and payment status.
    const from = params.get('from') ?? '';
    const to = params.get('to') ?? '';
    const paymentStatus = params.get('payment_status') ?? '';
    const list = invoicesDb
      .all()
      .filter((row) => search === '' || row.invoice_number.includes(search))
      .filter((row) => {
        if (customer === '') return true;
        const c = customerById(row.customer_id);
        return c !== null && (c.name.includes(customer) || (c.shop_name ?? '').includes(customer));
      })
      .filter((row) => seller === '' || String(row.seller_id) === seller)
      .filter((row) => status === '' || row.status === status)
      .filter((row) => from === '' || row.finalized_at.slice(0, 10) >= from)
      .filter((row) => to === '' || row.finalized_at.slice(0, 10) <= to)
      .filter((row) => paymentStatus === '' || paymentOf(row).status === paymentStatus);
    const page = paged(request, list);
    return ok({ ...page, items: page.items.map((row) => invoiceJson(row, isSuperAdmin(request), false)) });
  }),

  http.get(`${API}/invoices/:id`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const invoice = invoicesDb.find(Number(params['id']));
    return invoice
      ? ok(invoiceJson(invoice, isSuperAdmin(request), true))
      : fail(404, 'not_found', NOT_FOUND);
  }),

  http.get(`${API}/invoices/:id/returns`, ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const invoice = invoicesDb.find(Number(params['id']));
    if (!invoice) return fail(404, 'not_found', NOT_FOUND);
    const customer = customerById(invoice.customer_id);
    return ok(
      invoicesDb.returnsOf(invoice.id).map((row) => {
        let total = 0n;
        const items = row.items.map((item) => {
          const line = invoice.lines.find((l) => l.id === item.line_id);
          const unit = line?.adjusted_unit ?? '0.00';
          total += cents(unit) * BigInt(item.quantity);
          return {
            invoice_item_id: item.line_id,
            product_id: line?.product_id ?? 0,
            product_name: line?.product_name ?? '',
            quantity: item.quantity,
            restocked: true,
            unit_price: pairJson(pairOf(cents(unit))),
            line_total: pairJson(times(unit, item.quantity)),
          };
        });
        return {
          id: row.id,
          return_number: row.return_number,
          invoice: { id: invoice.id, invoice_number: invoice.invoice_number },
          customer: customer ? { id: customer.id, name: customer.name } : null,
          processed_by: row.processed_by,
          total: pairJson(pairOf(total)),
          settlement: {
            debt_reduced: pairJson(pairOf(total)),
            store_credit: pairJson(zeroPair()),
            refund: { usd: raw('0'), currency: null, amount: null, method: null },
          },
          deferred: false,
          reissued_invoice_id: row.reissued_invoice_id,
          reason: null,
          window_overridden: false,
          returned_at: row.returned_at,
          items,
        };
      }),
    );
  }),

  http.post(`${API}/invoices/:id/cancel`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const invoice = invoicesDb.find(Number(params['id']));
    if (!invoice) return fail(404, 'not_found', NOT_FOUND);
    if (!isSuperAdmin(request)) return fail(403, 'forbidden', FORBIDDEN);
    const missing = reasonMissing(await readBody(request));
    if (missing) return missing;
    if (invoice.status !== 'final')
      return fail(422, 'validation_failed', 'لا يمكن إلغاء فاتورة ملغاة أو مستبدلة بفاتورة جديدة.');
    if (invoicesDb.returnsOf(invoice.id).length > 0)
      return fail(422, 'validation_failed', 'لا يمكن إلغاء فاتورة عليها مرتجعات.');
    if (activePayments(invoice).length > 0)
      return fail(422, 'validation_failed', 'لا يمكن إلغاء فاتورة عليها دفعات. ألغِ الدفعات أولاً.');
    invoice.status = 'cancelled';
    for (const line of invoice.lines)
      moveStock(request, invoice, line.product_id, line.quantity, 'إلغاء فاتورة');
    return saved(request, invoice, DONE);
  }),

  http.post(`${API}/payments/:id/void`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    if (!isSuperAdmin(request)) return fail(403, 'forbidden', FORBIDDEN);
    const body = await readBody(request);
    if (text(body['reason']) === '')
      return fail(422, 'validation_failed', 'اكتب سبب إلغاء الدفعة.', { reason: ['السبب مطلوب.'] });
    const id = Number(params['id']);
    const holders = invoicesDb.withPayment(id);
    const payment = holders[0]?.payments.find((row) => row.id === id);
    if (!payment || !holders[0]) return fail(404, 'not_found', NOT_FOUND);
    if (payment.is_voided) return fail(422, 'validation_failed', 'هذه الدفعة ملغاة من قبل.');
    for (const invoice of holders)
      for (const row of invoice.payments) if (row.id === id) row.is_voided = true;
    const customer = customerById(holders[0].customer_id);
    const value = pairOf(cents(payment.usd));
    return ok(
      {
        id,
        customer: customer ? { id: customer.id, name: customer.name } : null,
        received_by: person(holders[0].seller_id),
        currency: payment.currency,
        amount: raw(payment.currency === 'usd' ? payment.usd : pounds(value.syp)),
        value: pairJson(value),
        exchange_rate: raw(RATE.toString()),
        method: payment.method,
        note: null,
        paid_at: payment.paid_at,
        is_voided: true,
        voided_at: timestamp(),
        void_reason: text(body['reason']),
        allocations: holders.map((invoice) => ({
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          amount_usd: raw(payment.usd),
        })),
      },
      DONE,
    );
  }),

  http.patch(`${API}/invoices/:id/payment-status`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const invoice = invoicesDb.find(Number(params['id']));
    if (!invoice) return fail(404, 'not_found', NOT_FOUND);
    if (invoice.status !== 'final')
      return fail(422, 'validation_failed', 'حالة الدفع تتغير على الفواتير النهائية فقط.');
    const body = await readBody(request);
    if (body['payment_status'] === 'paid') {
      const currency = body['currency'];
      const method = body['method'];
      const errors: Record<string, string[]> = {};
      if (currency !== 'usd' && currency !== 'syp') errors['currency'] = ['العملة مطلوبة.'];
      if (method !== 'cash' && method !== 'card' && method !== 'bank_transfer')
        errors['method'] = ['طريقة الدفع مطلوبة.'];
      if (Object.keys(errors).length > 0)
        return fail(422, 'validation_failed', 'البيانات غير صحيحة.', errors);
      const { dueUsd } = paymentOf(invoice);
      if (dueUsd === 0n) return fail(422, 'validation_failed', 'الفاتورة مدفوعة بالكامل.');
      invoice.payments.push({
        id: invoicesDb.nextPaymentId(),
        usd: toAmount(dueUsd),
        currency: currency as 'usd' | 'syp',
        method: method as FakeInvoicePayment['method'],
        paid_at: timestamp(),
        is_voided: false,
        shared: false,
      });
      return saved(request, invoice, 'تم تغيير حالة الدفع.');
    }
    if (body['payment_status'] === 'unpaid') {
      if (invoice.customer_id === null)
        return fail(422, 'customer_required', 'لا يمكن تحويل فاتورة بلا زبون إلى دين.');
      if (activePayments(invoice).some((payment) => payment.shared))
        return fail(
          422,
          'validation_failed',
          'على الفاتورة دفعة موزعة على فواتير أخرى أو تركت رصيداً للزبون. ألغِها من قائمة الدفعات.',
        );
      for (const payment of invoice.payments) payment.is_voided = true;
      return saved(request, invoice, 'تم تغيير حالة الدفع.');
    }
    return fail(422, 'validation_failed', 'حالة الدفع غير صحيحة.', {
      payment_status: ['اختر مدفوعة أو غير مدفوعة.'],
    });
  }),

  http.post(`${API}/invoices/:id/items`, async ({ request, params }) => {
    const invoice = editable(request, params['id']);
    if (invoice instanceof Response) return invoice;
    const body = await readBody(request);
    const missing = reasonMissing(body);
    if (missing) return missing;
    const product =
      body['product_id'] !== undefined
        ? productsDb.find(Number(body['product_id']))
        : (productsDb
            .all()
            .find((p) => p.barcode === text(body['barcode']) || p.product_code === text(body['barcode'])) ??
          null);
    if (!product) return fail(404, 'product_not_found', 'المنتج غير موجود.');
    const quantity = Number(text(body['quantity']));
    if (!Number.isInteger(quantity) || quantity < 1)
      return fail(422, 'validation_failed', 'الكمية غير صحيحة.', {
        quantity: ['الكمية يجب أن تكون أكبر من صفر.'],
      });
    if (product.stock_quantity < quantity) return insufficient(product.name, product.stock_quantity);
    const tier = invoice.price_tier;
    const category = product.category as { key: string | null; parent: { key: string | null } | null };
    invoice.lines.push({
      id: invoicesDb.nextLineId(),
      product_id: product.id,
      product_name: product.name,
      category_key: category.key ?? category.parent?.key ?? null,
      price_tier: tier,
      quantity,
      returned_quantity: 0,
      real_unit: product.prices[tier],
      adjusted_unit: product.prices[tier],
    });
    moveStock(request, invoice, product.id, -quantity, 'تعديل فاتورة');
    return saved(request, invoice);
  }),

  http.patch(`${API}/invoices/:id/items/:item`, async ({ request, params }) => {
    const invoice = editable(request, params['id']);
    if (invoice instanceof Response) return invoice;
    const body = await readBody(request);
    const missing = reasonMissing(body);
    if (missing) return missing;
    const line = invoice.lines.find((row) => row.id === Number(params['item']));
    if (!line) return fail(404, 'not_found', NOT_FOUND);
    const quantity = Number(text(body['quantity']));
    if (!Number.isInteger(quantity) || quantity < Math.max(1, line.returned_quantity))
      return fail(422, 'validation_failed', 'الكمية غير صحيحة.', {
        quantity: [
          line.returned_quantity > 0
            ? `لا تقل الكمية عن المرتجع (${String(line.returned_quantity)}).`
            : 'الكمية يجب أن تكون أكبر من صفر.',
        ],
      });
    const product = productsDb.find(line.product_id);
    const extra = quantity - line.quantity;
    if (product && extra > product.stock_quantity) return insufficient(product.name, product.stock_quantity);
    line.quantity = quantity;
    moveStock(request, invoice, line.product_id, -extra, 'تعديل فاتورة');
    return saved(request, invoice);
  }),

  // [fake-only] handoff "Also open": DELETE /invoices/{id}/items/{item_id}.
  http.delete(`${API}/invoices/:id/items/:item`, async ({ request, params }) => {
    const invoice = editable(request, params['id']);
    if (invoice instanceof Response) return invoice;
    const missing = reasonMissing(await readBody(request));
    if (missing) return missing;
    const line = invoice.lines.find((row) => row.id === Number(params['item']));
    if (!line) return fail(404, 'not_found', NOT_FOUND);
    if (line.returned_quantity > 0) return fail(422, 'validation_failed', 'لا يمكن حذف سطر عليه مرتجع.');
    if (invoice.lines.length === 1)
      return fail(422, 'validation_failed', 'لا يمكن حذف آخر سطر في الفاتورة. ألغِ الفاتورة بدلاً من ذلك.');
    invoice.lines = invoice.lines.filter((row) => row.id !== line.id);
    moveStock(request, invoice, line.product_id, line.quantity, 'تعديل فاتورة');
    return saved(request, invoice);
  }),

  http.put(`${API}/invoices/:id/prices`, async ({ request, params }) => {
    const invoice = editable(request, params['id']);
    if (invoice instanceof Response) return invoice;
    const body = await readBody(request);
    const missing = reasonMissing(body);
    if (missing) return missing;
    const currency = body['currency'] === 'syp' ? 'syp' : 'usd';
    const items = Array.isArray(body['items']) ? (body['items'] as Body[]) : [];
    const errors: Record<string, string[]> = {};
    if (items.length === 0) errors['items'] = ['غيّر سعراً واحداً على الأقل.'];
    const changes = items.map((item, index) => {
      const line = invoice.lines.find((row) => row.id === Number(item['id']));
      const value = text(item['adjusted_unit_price']);
      if (!line) errors[`items.${String(index)}.id`] = ['السطر غير موجود.'];
      if (!PRICE.test(value) || minorHalfUp(value) === 0n)
        errors[`items.${String(index)}.adjusted_unit_price`] = ['السعر يجب أن يكون أكبر من صفر.'];
      return { line, value };
    });
    if (Object.keys(errors).length > 0)
      return fail(422, 'validation_failed', Object.values(errors)[0]?.[0] ?? 'البيانات غير صحيحة.', errors);
    for (const { line, value } of changes) {
      if (!line) continue;
      const minor = minorHalfUp(value);
      line.adjusted_unit = toAmount(currency === 'syp' ? sypToUsdCents(minor, RATE) : minor);
    }
    return saved(request, invoice);
  }),

  http.patch(`${API}/invoices/:id`, async ({ request, params }) => {
    const invoice = editable(request, params['id']);
    if (invoice instanceof Response) return invoice;
    const body = await readBody(request);
    const missing = reasonMissing(body);
    if (missing) return missing;
    if (body['customer_id'] !== undefined) {
      const customer = customerById(Number(body['customer_id']));
      if (!customer)
        return fail(422, 'validation_failed', 'الزبون غير موجود.', { customer_id: ['الزبون غير موجود.'] });
      invoice.customer_id = customer.id;
    }
    if (body['notes'] !== undefined) invoice.notes = text(body['notes']) || null;
    return saved(request, invoice);
  }),

  http.get(`${API}/customers`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const search = new URL(request.url).searchParams.get('search')?.trim() ?? '';
    const list = fakeCustomers
      .filter(
        (c) =>
          search === '' ||
          c.name.includes(search) ||
          (c.shop_name ?? '').includes(search) ||
          c.phone.includes(search),
      )
      .map((c) => ({
        id: c.id,
        name: c.name,
        shop_name: c.shop_name,
        price_tier: c.price_tier,
        price_tier_label: PRICE_TIER_LABEL[c.price_tier],
        phone: c.phone,
        address: null,
        notes: null,
        created_at: '2026-10-01T09:00:00+00:00',
      }));
    return ok(paged(request, list));
  }),

  http.get(`${API}/users`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    if (!isSuperAdmin(request)) return fail(403, 'forbidden', FORBIDDEN);
    return ok(
      paged(
        request,
        fakeUsers.map(({ id, name, email, phone, role, role_label, is_active }) => ({
          id,
          name,
          email,
          phone,
          role,
          role_label,
          is_active,
        })),
      ),
    );
  }),
];
