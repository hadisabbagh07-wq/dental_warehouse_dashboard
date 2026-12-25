import { toIsoDate } from '@/core/dates';
import { http, type HttpHandler } from 'msw';
import { customerById } from '../db/customers';
import { type FakeInvoicePayment, invoicesDb } from '../db/invoices';
import { authDb } from '../db/users';
import {
  allPayments,
  debtors,
  debtAging,
  debtsSummary,
  openInvoices,
  paymentEntityJson,
  paymentOf,
  pairOf,
  person,
  plain,
  pounds,
  RATE,
  timestamp,
} from '../ledger';
import { minorHalfUp, pairJson, sypToUsdCents, toAmount, zeroPair } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

/** Debts and payments (docs/api_contract.md §8), all read from the invoices (src/fake/ledger.ts). */
const NOT_FOUND = 'العنصر المطلوب غير موجود.';
const PAYMENT_LABEL: Record<string, string> = {
  unpaid: 'دين (ما دفع شي)',
  partial: 'دفعة جزئية',
  paid: 'مدفوعة',
};
const AMOUNT = /^\d{1,9}(\.\d{1,4})?$/;
const withCommas = (text: string) => text.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function paged<T>(params: URLSearchParams, items: readonly T[]) {
  const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  return {
    items: items.slice((page - 1) * perPage, page * perPage),
    pagination: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(items.length / perPage)),
      per_page: perPage,
      total: items.length,
    },
  };
}

const customerRef = (id: number | null) => {
  const customer = customerById(id);
  return customer
    ? { id: customer.id, name: customer.name, shop_name: customer.shop_name, phone: customer.phone }
    : null;
};

type Body = Record<string, unknown>;
const text = (value: unknown) =>
  typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';

export const debtsHandlers: HttpHandler[] = [
  // Before `*/debts`: with `API = '*'` that pattern also matches `/reports/debts`.
  http.get(`${API}/reports/debts`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const name = params.get('customer_name')?.trim() ?? '';
    const customerId = params.get('customer_id') ?? '';
    const status = params.get('status') ?? '';
    const overdueOnly = params.get('overdue') === '1';
    const sort = params.get('sort') ?? 'remaining';
    const rows = openInvoices()
      .map((invoice) => ({
        invoice,
        payment: paymentOf(invoice),
        customer: customerById(invoice.customer_id),
      }))
      .filter(({ customer }) => name === '' || (customer?.name.includes(name) ?? false))
      .filter(({ customer }) => customerId === '' || String(customer?.id) === customerId)
      .filter(({ payment }) => status === '' || payment.status === status)
      .filter(({ payment }) => !overdueOnly || payment.is_overdue);
    if (sort === 'newest') rows.reverse();
    if (sort === 'remaining')
      rows.sort((a, b) =>
        b.payment.dueUsd > a.payment.dueUsd ? 1 : b.payment.dueUsd < a.payment.dueUsd ? -1 : 0,
      );
    let total = zeroPair();
    let paid = zeroPair();
    for (const { payment } of rows) {
      total = { usd: total.usd + payment.adjusted.usd, syp: total.syp + payment.adjusted.syp };
      paid = { usd: paid.usd + payment.paidMinor.usd, syp: paid.syp + payment.paidMinor.syp };
    }
    const remaining = { usd: total.usd - paid.usd, syp: total.syp - paid.syp };
    return ok({
      summary: {
        invoices_count: rows.length,
        debtors_count: new Set(rows.map(({ invoice }) => invoice.customer_id)).size,
        unpaid_count: rows.filter(({ payment }) => payment.status === 'unpaid').length,
        partial_count: rows.filter(({ payment }) => payment.status === 'partial').length,
        total: pairJson(total),
        paid: pairJson(paid),
        remaining: pairJson(remaining),
        summary: `مدفوع ${plain(paid.usd)} من ${plain(total.usd)} $ (${pounds(paid.syp)} من ${pounds(total.syp)} ل.س)`,
      },
      invoices: paged(
        params,
        rows.map(({ invoice, payment }) => ({
          invoice_id: invoice.id,
          invoice_number: invoice.invoice_number,
          customer: customerRef(invoice.customer_id),
          seller: person(invoice.seller_id),
          payment_status: payment.status,
          payment_status_label: PAYMENT_LABEL[payment.status] ?? payment.status,
          total: pairJson(payment.adjusted),
          paid: payment.paid,
          remaining: payment.due,
          summary: payment.summary,
          due_date: invoice.due_date,
          is_overdue: payment.is_overdue,
          finalized_at: invoice.finalized_at,
        })),
      ),
    });
  }),

  http.get(`${API}/debts`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const rows = debtors().map((row) => ({
      customer_id: row.customer?.id ?? 0,
      customer_name: row.customer?.name ?? '',
      customer_phone: row.customer?.phone ?? '',
      open_invoices: row.invoices.length,
      debt: pairJson(row.debt),
      overdue_usd: pairJson(row.overdue).usd,
      oldest_invoice_at: row.oldest,
    }));
    return ok({ summary: debtsSummary(), debtors: paged(params, rows) });
  }),

  // v14: buckets of open debt by invoice age, then the same per customer (paged).
  http.get(`${API}/reports/debt-aging`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const aging = debtAging(toIsoDate(new Date()));
    return ok({ ...aging, customers: paged(new URL(request.url).searchParams, aging.customers) });
  }),

  // Largest remaining debt first (like the API sample).
  http.get(`${API}/reports/debtors`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const rows = debtors().map((row) => ({
      customer: customerRef(row.customer?.id ?? null),
      open_invoices: row.invoices.length,
      unpaid_invoices: row.unpaid,
      partial_invoices: row.partial,
      total: pairJson(row.total),
      paid: pairJson(row.paid),
      remaining: pairJson(row.debt),
      summary: `دفع ${plain(row.paid.usd)} من ${plain(row.total.usd)} $`,
      oldest_invoice_at: row.oldest,
    }));
    return ok(paged(new URL(request.url).searchParams, rows));
  }),

  http.get(`${API}/payments`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const voided = params.get('voided');
    const rows = allPayments()
      .filter(({ payment }) => voided === null || payment.is_voided === (voided === '1'))
      .map(({ payment, holders }) => paymentEntityJson(payment, holders));
    return ok(paged(params, rows));
  }),

  // A payment on one invoice: any amount up to the remaining (a debt can be paid in installments).
  http.post(`${API}/invoices/:id/payments`, async ({ request, params }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const user = authDb.userForToken(bearerToken(request));
    if (user?.role === 'worker') return fail(403, 'forbidden', 'ليس لديك صلاحية لتنفيذ هذا الإجراء.');
    const invoice = invoicesDb.find(Number(params['id']));
    if (!invoice) return fail(404, 'not_found', NOT_FOUND);
    const body = (await request.json().catch(() => ({}))) as Body;
    const amount = text(body['amount']);
    const currency = body['currency'];
    const method = body['method'];
    const errors: Record<string, string[]> = {};
    if (!AMOUNT.test(amount) || minorHalfUp(amount) === 0n)
      errors['amount'] = ['المبلغ يجب أن يكون أكبر من صفر.'];
    if (currency !== 'usd' && currency !== 'syp') errors['currency'] = ['العملة مطلوبة.'];
    if (method !== 'cash' && method !== 'card' && method !== 'bank_transfer')
      errors['method'] = ['طريقة الدفع مطلوبة.'];
    const first = Object.values(errors)[0]?.[0];
    if (first !== undefined) return fail(422, 'validation_failed', first, errors);
    if (invoice.status !== 'final')
      return fail(422, 'validation_failed', 'الدفع يُسجَّل على الفواتير النهائية فقط.');
    const { dueUsd, dueMinor } = paymentOf(invoice);
    if (dueUsd === 0n) return fail(422, 'validation_failed', 'الفاتورة مدفوعة بالكامل.');
    const minor = minorHalfUp(amount);
    // Like v12: more than the remaining is refused (no store credit from an invoice payment).
    const tooMuch = currency === 'syp' ? minor > dueMinor.syp : minor > dueUsd;
    if (tooMuch) {
      const message = `المبلغ أكبر من المتبقي على الفاتورة (${plain(dueUsd)} $ = ${withCommas(plain(dueMinor.syp))} ل.س).`;
      return fail(422, 'validation_failed', message, { amount: [message] });
    }
    // Paying the SYP remaining exactly settles the invoice (no rounding left behind).
    const usd = currency === 'syp' ? (minor === dueMinor.syp ? dueUsd : sypToUsdCents(minor, RATE)) : minor;
    const payment: FakeInvoicePayment = {
      id: invoicesDb.nextPaymentId(),
      usd: toAmount(usd),
      typed: toAmount(minor),
      currency: currency as 'usd' | 'syp',
      method: method as FakeInvoicePayment['method'],
      paid_at: timestamp(),
      received_by: user?.id ?? 0,
      note: text(body['note']) || null,
      is_voided: false,
      voided_at: null,
      void_reason: null,
      shared: false,
    };
    invoice.payments.push(payment);
    const json = paymentEntityJson(payment, [invoice]);
    return ok({ ...json, value: pairJson(pairOf(usd)) }, 'تمت الإضافة بنجاح.', 201);
  }),
];
