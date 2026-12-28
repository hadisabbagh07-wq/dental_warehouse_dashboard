import { http, type HttpHandler } from 'msw';
import { customerById, PRICE_TIER_LABEL } from '../db/customers';
import {
  type FakeInvoice,
  type FakeInvoiceHistory,
  type FakeInvoiceLine,
  type FakeInvoicePayment,
  invoicesDb,
} from '../db/invoices';
import { productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb } from '../db/users';
import {
  activePayments,
  paymentEntityJson,
  paymentOf,
  pairOf,
  person,
  pounds,
  RATE,
  times,
  timestamp,
  totalsOf,
} from '../ledger';
import { cents, minorHalfUp, pairJson, raw, sypToUsdCents, toAmount, zeroPair } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

/** Sale invoices (docs/api_contract.md §7–8). Every amount and status is decided here, never in the UI. */
const NOT_FOUND = 'العنصر المطلوب غير موجود.';
const FORBIDDEN = 'ليس لديك صلاحية لتنفيذ هذا الإجراء.';
const EDIT_FORBIDDEN = 'تعديل الفاتورة بعد إنهائها للسوبر أدمن بس.';
const DONE = 'تمت العملية بنجاح.';
const EDITED = 'تم تعديل الفاتورة.';
const STATUS_LABEL = { final: 'نهائية', replaced: 'مستبدلة بفاتورة جديدة', cancelled: 'ملغاة' } as const;
const PAYMENT_LABEL = { paid: 'مدفوعة', unpaid: 'دين', partial: 'مدفوعة جزئياً' } as const;
const HISTORY_LABEL = {
  cancel: 'إلغاء الفاتورة',
  edit: 'تعديل الفاتورة',
  payment_void: 'إبطال دفعة',
} as const;
const REISSUE_LABEL = { return: 'مرتجع', settlement: 'تسوية' } as const;
const PRICE = /^\d{1,9}(\.\d{1,4})?$/;
const DAY_MS = 86_400_000;

const userOf = (request: Request) => authDb.userForToken(bearerToken(request));
const isSuperAdmin = (request: Request) => userOf(request)?.role === 'super_admin';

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
    // v15 §7: the unit sold, as at sale time.
    product_unit_id: line.product_unit_id ?? null,
    unit_name: line.unit_name ?? null,
    unit_factor: line.unit_factor ?? 1,
    base_quantity: line.quantity * (line.unit_factor ?? 1),
  };
}

function paymentJson(payment: FakeInvoicePayment) {
  const value = pairOf(cents(payment.usd));
  return {
    payment_id: payment.id,
    amount: pairJson(value),
    currency: payment.currency,
    original_amount: raw(payment.typed ?? (payment.currency === 'usd' ? payment.usd : pounds(value.syp))),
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
function historyJson(entry: FakeInvoiceHistory) {
  return {
    action: entry.action,
    action_label: HISTORY_LABEL[entry.action],
    reason: entry.reason,
    user: entry.user_id === null ? null : person(entry.user_id),
    payment_id: entry.payment_id,
    at: entry.at,
  };
}

/** Adds a v14 `history[]` entry for an action done by the signed-in user (newest first, as v14). */
function logAction(
  request: Request,
  invoice: FakeInvoice,
  action: FakeInvoiceHistory['action'],
  reason: string | null,
  paymentId: number | null = null,
) {
  invoice.history.unshift({
    action,
    reason,
    user_id: userOf(request)?.id ?? null,
    payment_id: paymentId,
    at: timestamp(),
  });
}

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
    payment_status: status,
    payment_status_label:
      status in PAYMENT_LABEL ? PAYMENT_LABEL[status as keyof typeof PAYMENT_LABEL] : status,
    notes: invoice.notes,
    ...(full
      ? {
          items: invoice.lines.map((line) => lineJson(line, superAdmin)),
          payments: invoice.payments.map(paymentJson),
          history: invoice.history.map(historyJson),
        }
      : {}),
    expires_at: null,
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

/** A v14 refusal about the invoice itself (`errors.invoice`). */
const refusedOn = (code: string, message: string) => fail(422, code, message, { invoice: [message] });

const saved = (request: Request, invoice: FakeInvoice, message = EDITED) =>
  ok(invoiceJson(invoice, isSuperAdmin(request), true), message);

/** A final-invoice edit: logged in `history[]` with its reason (v14), then the invoice. */
const edited = (request: Request, invoice: FakeInvoice, body: Body) => {
  logAction(request, invoice, 'edit', text(body['reason']));
  return saved(request, invoice);
};

export const invoicesHandlers: HttpHandler[] = [
  http.get(`${API}/invoices`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const search = params.get('search')?.trim().toUpperCase() ?? '';
    const customer = params.get('customer_name')?.trim() ?? '';
    const seller = params.get('seller_id') ?? '';
    const status = params.get('status') ?? '';
    // v14: invoice date range (inclusive) and payment status.
    const from = params.get('date_from') ?? '';
    const to = params.get('date_to') ?? '';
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
      // v15: one value or a comma list (`unpaid,partial`, BF-46).
      .filter((row) => paymentStatus === '' || paymentStatus.split(',').includes(paymentOf(row).status));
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
    const body = await readBody(request);
    const missing = reasonMissing(body);
    if (missing) return missing;
    if (invoice.status === 'cancelled') return refusedOn('invoice_cancelled', 'لا يمكن تعديل فاتورة ملغاة.');
    if (invoice.status === 'replaced')
      return refusedOn('invoice_replaced', 'هي الفاتورة انلغت وطلعت بدالها فاتورة جديدة.');
    if (invoicesDb.returnsOf(invoice.id).length > 0)
      return fail(422, 'validation_failed', 'لا يمكن إلغاء فاتورة عليها مرتجعات.');
    if (activePayments(invoice).length > 0)
      return refusedOn(
        'invoice_has_payments',
        'على الفاتورة دفعات مسجّلة. أبطِل الدفعات أولاً (سوبر أدمن) ثم ألغِ الفاتورة.',
      );
    invoice.status = 'cancelled';
    logAction(request, invoice, 'cancel', text(body['reason']));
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
    if (payment.is_voided)
      return fail(422, 'payment_already_voided', 'هذه الدفعة مُبطلة مسبقاً.', {
        payment: ['هذه الدفعة مُبطلة مسبقاً.'],
      });
    const reason = text(body['reason']);
    const at = timestamp();
    for (const invoice of holders) {
      for (const row of invoice.payments)
        if (row.id === id) Object.assign(row, { is_voided: true, voided_at: at, void_reason: reason });
      logAction(request, invoice, 'payment_void', reason, id);
    }
    return ok(paymentEntityJson(payment, holders), DONE);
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
      if (dueUsd === 0n)
        return fail(422, 'already_paid', 'الفاتورة مدفوعة بالكامل أصلاً.', {
          payment_status: ['الفاتورة مدفوعة بالكامل أصلاً.'],
        });
      invoice.payments.push({
        id: invoicesDb.nextPaymentId(),
        usd: toAmount(dueUsd),
        currency: currency as 'usd' | 'syp',
        method: method as FakeInvoicePayment['method'],
        paid_at: timestamp(),
        received_by: userOf(request)?.id ?? 0,
        note: text(body['note']) || null,
        is_voided: false,
        voided_at: null,
        void_reason: null,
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
      for (const payment of activePayments(invoice)) {
        payment.is_voided = true;
        logAction(request, invoice, 'payment_void', text(body['reason']) || null, payment.id);
      }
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
    return edited(request, invoice, body);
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
    return edited(request, invoice, body);
  }),

  // [fake-only] handoff "Also open": DELETE /invoices/{id}/items/{item_id}.
  http.delete(`${API}/invoices/:id/items/:item`, async ({ request, params }) => {
    const invoice = editable(request, params['id']);
    if (invoice instanceof Response) return invoice;
    const body = await readBody(request);
    const missing = reasonMissing(body);
    if (missing) return missing;
    const line = invoice.lines.find((row) => row.id === Number(params['item']));
    if (!line) return fail(404, 'not_found', NOT_FOUND);
    if (line.returned_quantity > 0) return fail(422, 'validation_failed', 'لا يمكن حذف سطر عليه مرتجع.');
    if (invoice.lines.length === 1)
      return fail(422, 'validation_failed', 'لا يمكن حذف آخر سطر في الفاتورة. ألغِ الفاتورة بدلاً من ذلك.');
    invoice.lines = invoice.lines.filter((row) => row.id !== line.id);
    moveStock(request, invoice, line.product_id, line.quantity, 'تعديل فاتورة');
    return edited(request, invoice, body);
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
    return edited(request, invoice, body);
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
    return edited(request, invoice, body);
  }),
];
