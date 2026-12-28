import { customerById } from './db/customers';
import { type FakeInvoice, type FakeInvoicePayment, invoicesDb } from './db/invoices';
import { fakeUsers } from './db/users';
import { servesV15 } from './v15';
import { cents, FAKE_RATE, marginPercent, pairJson, raw, toAmount, usdToSyp, zeroPair } from './money';

/**
 * The fake server's books: invoice totals, payments, balances and debts, all worked out from the
 * invoices so every fake endpoint tells the same story. Fake only (CLAUDE.md: "Fakes may compute").
 */
export const RATE = FAKE_RATE;
const DAY_MS = 86_400_000;

export const timestamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
export const pairOf = (usdCents: bigint) => ({ usd: usdCents, syp: usdToSyp(usdCents, RATE) });
export const times = (usdText: string, quantity: number) => pairOf(cents(usdText) * BigInt(quantity));
export const pounds = (sypMinor: bigint) => (sypMinor / 100n).toString();
export const plain = (minor: bigint) => toAmount(minor).replace(/\.00$/, '');

export const person = (id: number) => {
  const user = fakeUsers.find((row) => row.id === id);
  return { id, name: user?.name ?? '' };
};

export function totalsOf(invoice: FakeInvoice) {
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

export const activePayments = (invoice: FakeInvoice) =>
  invoice.payments.filter((payment) => !payment.is_voided);

export function paymentOf(invoice: FakeInvoice) {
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
    adjusted,
    paidMinor: paid,
    dueMinor: due,
    dueUsd: due.usd,
  };
}

/** Final invoices of a customer that still have something due, oldest first. */
export function openInvoices(customerId?: number) {
  return invoicesDb
    .all()
    .filter((invoice) => invoice.status === 'final' && invoice.customer_id !== null)
    .filter((invoice) => customerId === undefined || invoice.customer_id === customerId)
    .filter((invoice) => paymentOf(invoice).dueUsd > 0n)
    .reverse();
}

/** A payment as v12 `Payment`; a payment may sit on several invoices (its allocations). */
export function paymentEntityJson(payment: FakeInvoicePayment, holders: readonly FakeInvoice[]) {
  const customer = customerById(holders[0]?.customer_id ?? null);
  const value = pairOf(cents(payment.usd) * BigInt(Math.max(1, holders.length)));
  return {
    id: payment.id,
    customer: customer ? { id: customer.id, name: customer.name } : null,
    received_by: person(payment.received_by),
    currency: payment.currency,
    amount: raw(payment.typed ?? (payment.currency === 'usd' ? toAmount(value.usd) : pounds(value.syp))),
    value: pairJson(value),
    exchange_rate: raw(RATE.toString()),
    method: payment.method,
    note: payment.note,
    paid_at: payment.paid_at,
    is_voided: payment.is_voided,
    voided_at: payment.voided_at,
    void_reason: payment.void_reason,
    allocations: holders.map((invoice) => ({
      invoice_id: invoice.id,
      invoice_number: invoice.invoice_number,
      amount_usd: raw(payment.usd),
    })),
  };
}

/** Every payment once (newest first) with the invoices that hold it. */
export function allPayments() {
  const seen = new Map<number, { payment: FakeInvoicePayment; holders: FakeInvoice[] }>();
  for (const invoice of invoicesDb.all())
    for (const payment of invoice.payments) {
      const entry = seen.get(payment.id);
      if (entry) entry.holders.push(invoice);
      else seen.set(payment.id, { payment, holders: [invoice] });
    }
  return [...seen.values()].sort(
    (a, b) => b.payment.paid_at.localeCompare(a.payment.paid_at) || b.payment.id - a.payment.id,
  );
}

const sum = (pairs: { usd: bigint; syp: bigint }[]) =>
  pairs.reduce((total, pair) => ({ usd: total.usd + pair.usd, syp: total.syp + pair.syp }), zeroPair());

/** `GET /customers/{id}/account`. */
export function accountOf(customerId: number) {
  const finals = invoicesDb
    .all()
    .filter((invoice) => invoice.status === 'final' && invoice.customer_id === customerId);
  const ledger = finals.map((invoice) => ({ invoice, ...paymentOf(invoice) }));
  const outstanding = sum(ledger.map((row) => row.dueMinor));
  const overdue = sum(ledger.filter((row) => row.is_overdue).map((row) => row.dueMinor));
  const credit = pairOf(cents(customerById(customerId)?.credit_usd ?? '0.00'));
  const open = openInvoices(customerId).map((invoice) => {
    const payment = paymentOf(invoice);
    return {
      id: invoice.id,
      invoice_number: invoice.invoice_number,
      finalized_at: invoice.finalized_at,
      due_date: invoice.due_date,
      is_overdue: payment.is_overdue,
      payment_status: payment.status,
      total: pairJson(payment.adjusted),
      paid: payment.paid,
      due: payment.due,
    };
  });
  const json = {
    invoiced: pairJson(sum(ledger.map((row) => row.adjusted))),
    paid: pairJson(sum(ledger.map((row) => row.paidMinor))),
    outstanding_debt: pairJson(outstanding),
    overdue_debt: pairJson(overdue),
    credit: pairJson(credit),
    net_balance: pairJson({ usd: outstanding.usd - credit.usd, syp: outstanding.syp - credit.syp }),
    open_invoices_count: open.length,
    open_invoices: open,
  };
  return { json, outstandingUsd: outstanding.usd };
}

/** Zone-less like the real `oldest_invoice_at` (BF-13). */
const zoneless = (iso: string) => iso.slice(0, 19).replace('T', ' ');

/** Debtors, largest debt first: what `/debts` and `/reports/debtors` group by customer. */
export function debtors() {
  const byCustomer = new Map<number, FakeInvoice[]>();
  for (const invoice of openInvoices()) {
    const id = invoice.customer_id ?? 0;
    byCustomer.set(id, [...(byCustomer.get(id) ?? []), invoice]);
  }
  return [...byCustomer.entries()]
    .map(([id, invoices]) => {
      const rows = invoices.map(paymentOf);
      const oldest = invoices[0]?.finalized_at ?? null;
      return {
        customer: customerById(id),
        invoices,
        total: sum(rows.map((row) => row.adjusted)),
        paid: sum(rows.map((row) => row.paidMinor)),
        debt: sum(rows.map((row) => row.dueMinor)),
        overdue: sum(rows.filter((row) => row.is_overdue).map((row) => row.dueMinor)),
        unpaid: rows.filter((row) => row.status === 'unpaid').length,
        partial: rows.filter((row) => row.status === 'partial').length,
        oldest: oldest === null ? null : zoneless(oldest),
      };
    })
    .sort((a, b) => (b.debt.usd > a.debt.usd ? 1 : b.debt.usd < a.debt.usd ? -1 : 0));
}

/** v14 `GET /reports/debt-aging` buckets, with the server's labels. */
const AGE_BUCKETS = [
  { bucket: '0_30', label: 'لحد 30 يوم', max: 30 },
  { bucket: '31_60', label: 'من 31 لـ 60 يوم', max: 60 },
  { bucket: '61_90', label: 'من 61 لـ 90 يوم', max: 90 },
  { bucket: 'over_90', label: 'أكتر من 90 يوم', max: Infinity },
] as const;
const ageOf = (finalizedAt: string) => Math.floor((Date.now() - Date.parse(finalizedAt)) / DAY_MS);
const bucketOf = (finalizedAt: string) => {
  const days = ageOf(finalizedAt);
  return AGE_BUCKETS.find((b) => days <= b.max)?.bucket ?? 'over_90';
};

/**
 * `GET /reports/debt-aging` like v14: totals per age bucket, then per customer (paged).
 * v15 adds `share_percent`: the bucket's share of all debts in USD, 2 dp, 0 when there are none.
 */
export function debtAging(asOf: string) {
  const rows = openInvoices().map((invoice) => ({ invoice, ...paymentOf(invoice) }));
  const total = sum(rows.map((row) => row.dueMinor));
  const inBucket = (bucket: string, list: typeof rows) =>
    list.filter((row) => bucketOf(row.invoice.finalized_at) === bucket);
  return {
    as_of: asOf,
    invoices_count: rows.length,
    total: pairJson(total),
    buckets: AGE_BUCKETS.map(({ bucket, label }) => {
      const list = inBucket(bucket, rows);
      const debt = sum(list.map((row) => row.dueMinor));
      return {
        bucket,
        label,
        invoices_count: list.length,
        debt: pairJson(debt),
        ...(servesV15() ? { share_percent: raw(marginPercent(debt.usd, total.usd) ?? '0') } : {}),
      };
    }),
    customers: debtors().map((debtor) => {
      const list = rows.filter((row) => debtor.invoices.includes(row.invoice));
      return {
        customer: debtor.customer
          ? {
              id: debtor.customer.id,
              name: debtor.customer.name,
              shop_name: debtor.customer.shop_name,
              phone: debtor.customer.phone,
            }
          : null,
        invoices_count: list.length,
        total: pairJson(debtor.debt),
        oldest_invoice_at: debtor.invoices[0]?.finalized_at ?? null,
        ...Object.fromEntries(
          AGE_BUCKETS.map(({ bucket }) => [
            bucket,
            pairJson(sum(inBucket(bucket, list).map((row) => row.dueMinor))),
          ]),
        ),
      };
    }),
  };
}

/** `GET /debts` → `summary`. */
export function debtsSummary() {
  const open = openInvoices();
  const rows = open.map((invoice) => ({ invoice, ...paymentOf(invoice) }));
  const total = sum(rows.map((row) => row.dueMinor));
  const overdueRows = rows.filter((row) => row.is_overdue);
  return {
    debtors_count: new Set(open.map((invoice) => invoice.customer_id)).size,
    open_invoices: open.length,
    overdue_invoices: overdueRows.length,
    total_debt: pairJson(total),
    overdue_debt: pairJson(sum(overdueRows.map((row) => row.dueMinor))),
  };
}
