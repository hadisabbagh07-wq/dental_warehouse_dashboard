import { liveCategory } from '../handlers/products';
import { productsDb } from './products';
import { unitsDb } from './units';
import { fakeUsers } from './users';

/**
 * Fake sale invoices (dev, e2e and tests only), docs/api_contract.md §7. Amounts are USD text with
 * 2 decimals; the handler derives SYP at FAKE_RATE (133) and every total (fakes may compute, CLAUDE.md).
 * The seed does not move stock: the stock seed has its own sales. Edits in the dashboard do.
 */
export type Tier = 'first' | 'second';

export interface FakeInvoiceLine {
  id: number;
  product_id: number;
  product_name: string;
  /** Target fields (handoff [10] and [8]). */
  category_key: string | null;
  price_tier: Tier;
  quantity: number;
  returned_quantity: number;
  /** The product's own price at sale time (super admin sees it). */
  real_unit: string;
  /** The price on the invoice (with the seller's increase). */
  adjusted_unit: string;
  /** v15: the unit sold and its factor, as at sale time (null / 1 without units). */
  product_unit_id?: number | null;
  unit_name?: string | null;
  unit_factor?: number;
}

export interface FakeInvoicePayment {
  id: number;
  usd: string;
  currency: 'usd' | 'syp';
  method: 'cash' | 'card' | 'bank_transfer';
  paid_at: string;
  /** The amount as typed, in its own currency (else worked out from `usd`). */
  typed?: string;
  /** User id of whoever took the money. */
  received_by: number;
  note: string | null;
  is_voided: boolean;
  voided_at: string | null;
  void_reason: string | null;
  /** A customer-account payment also allocated to other invoices (v12: `unpaid` is refused). */
  shared: boolean;
}

export interface FakeReturn {
  id: number;
  return_number: string;
  invoice_id: number;
  processed_by: { id: number; name: string };
  returned_at: string;
  reissued_invoice_id: number | null;
  items: { line_id: number; quantity: number }[];
}

/** `Invoice.history[]` (v14). */
export interface FakeInvoiceHistory {
  action: 'cancel' | 'edit' | 'payment_void';
  reason: string | null;
  user_id: number | null;
  payment_id: number | null;
  at: string;
}

export interface FakeInvoice {
  id: number;
  invoice_number: string;
  status: 'final' | 'replaced' | 'cancelled';
  customer_id: number | null;
  seller_id: number;
  price_tier: Tier;
  finalized_at: string;
  due_date: string | null;
  notes: string | null;
  lines: FakeInvoiceLine[];
  payments: FakeInvoicePayment[];
  reissue: { reason: 'return' | 'settlement' | null; replaces: number | null; replaced_by: number | null };
  history: FakeInvoiceHistory[];
}

type LineSeed = [productId: number, quantity: number, tier: Tier, adjusted?: string];
type PaymentSeed = [
  currency: 'usd' | 'syp',
  method: FakeInvoicePayment['method'],
  part?: string,
  shared?: boolean,
];

interface Seed {
  date: string;
  customer: number | null;
  seller: number;
  lines: LineSeed[];
  /** Paid in full unless `part` is given; no payment → unpaid. */
  payment?: PaymentSeed;
  due?: string;
  status?: FakeInvoice['status'];
  notes?: string;
  reissue?: FakeInvoice['reissue'];
  returned?: Record<number, number>;
  /** v14 `history[]`, newest first. */
  history?: FakeInvoiceHistory[];
}

const SEEDS: Seed[] = [
  {
    date: '2026-11-18T09:20:00+00:00',
    customer: 100,
    seller: 3,
    lines: [
      [2, 100, 'first'],
      [3, 20, 'first'],
    ],
    due: '2026-12-03',
  },
  {
    date: '2026-11-25T11:05:00+00:00',
    customer: 101,
    seller: 2,
    lines: [
      [1, 2, 'first'],
      [6, 1, 'first'],
    ],
    payment: ['usd', 'cash'],
  },
  {
    date: '2026-12-02T10:30:00+00:00',
    customer: 107,
    seller: 3,
    lines: [
      [4, 5, 'second', '2.25'],
      [10, 2, 'second'],
    ],
    payment: ['syp', 'cash'],
  },
  {
    date: '2026-12-03T13:15:00+00:00',
    customer: null,
    seller: 3,
    lines: [
      [11, 10, 'second'],
      [12, 2, 'second'],
    ],
    payment: ['usd', 'cash'],
    notes: 'زبون نقدي',
  },
  {
    date: '2026-12-05T08:45:00+00:00',
    customer: 104,
    seller: 2,
    lines: [
      [13, 10, 'first'],
      [14, 5, 'first'],
    ],
    payment: ['usd', 'cash', '50.00', true],
    due: '2027-01-04',
  },
  {
    date: '2026-12-06T12:00:00+00:00',
    customer: 102,
    seller: 4,
    lines: [
      [1, 1, 'first'],
      [8, 1, 'first'],
      [5, 2, 'first'],
    ],
    status: 'replaced',
    due: '2027-01-05',
    reissue: { reason: 'return', replaces: null, replaced_by: 7 },
    returned: { 2: 1 },
  },
  {
    date: '2026-12-08T09:10:00+00:00',
    customer: 102,
    seller: 2,
    lines: [
      [1, 1, 'first'],
      [8, 1, 'first'],
      [5, 1, 'first'],
    ],
    due: '2027-01-07',
    reissue: { reason: 'return', replaces: 6, replaced_by: null },
    notes: 'بدل الفاتورة INV-202612-00006 (مرتجع)',
  },
  {
    date: '2026-12-09T15:40:00+00:00',
    customer: 110,
    seller: 3,
    lines: [[16, 1, 'second', '39.50']],
    status: 'cancelled',
    history: [
      {
        action: 'cancel',
        reason: 'انعملت مرتين بالغلط',
        user_id: 1,
        payment_id: null,
        at: '2026-12-09T16:05:00+00:00',
      },
    ],
  },
  {
    date: '2026-12-10T10:00:00+00:00',
    customer: 103,
    seller: 4,
    lines: [
      [9, 1, 'first', '185.00'],
      [1, 1, 'first'],
    ],
    due: '2026-12-25',
    notes: 'تسليم بعد الظهر',
  },
  {
    date: '2026-12-12T11:30:00+00:00',
    customer: 100,
    seller: 2,
    lines: [
      [7, 30, 'second'],
      [2, 50, 'second'],
    ],
    payment: ['syp', 'cash'],
  },
  {
    date: '2026-12-13T14:20:00+00:00',
    customer: null,
    seller: 1,
    lines: [
      [15, 1, 'first'],
      [17, 2, 'first'],
    ],
    payment: ['usd', 'card'],
  },
  {
    date: '2026-12-14T09:50:00+00:00',
    customer: 101,
    seller: 3,
    lines: [
      [4, 10, 'first'],
      [10, 3, 'first'],
      [6, 1, 'first'],
    ],
    due: '2027-01-13',
  },
  {
    date: '2026-12-15T12:40:00+00:00',
    customer: 104,
    seller: 4,
    lines: [
      [13, 20, 'first'],
      [18, 5, 'first'],
    ],
    payment: ['usd', 'bank_transfer'],
  },
  {
    date: '2026-12-15T16:05:00+00:00',
    customer: 107,
    seller: 3,
    lines: [[8, 1, 'second']],
    due: '2027-01-14',
  },
  // Older debts (listed last by date): they fill the 30–60 and > 60 day aging buckets.
  {
    date: '2026-10-02T10:15:00+00:00',
    customer: 103,
    seller: 2,
    lines: [
      [3, 30, 'first'],
      [6, 2, 'first'],
    ],
    due: '2026-10-17',
  },
  {
    date: '2026-11-06T13:30:00+00:00',
    customer: 111,
    seller: 3,
    lines: [[2, 40, 'first']],
    due: '2026-11-21',
  },
];

export const invoiceNumber = (id: number, isoDate: string) =>
  `INV-${isoDate.slice(0, 4)}${isoDate.slice(5, 7)}-${String(id).padStart(5, '0')}`;

/** USD text × quantity, for the seed's full payments only. */
function lineSum(lines: FakeInvoiceLine[]): string {
  let cents = 0n;
  for (const line of lines) {
    const [int = '0', frac = '00'] = line.adjusted_unit.split('.');
    cents += (BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'))) * BigInt(line.quantity);
  }
  return `${(cents / 100n).toString()}.${(cents % 100n).toString().padStart(2, '0')}`;
}

/** v15: seed lines are sold in the product's base unit (factor 1), when it has units. */
function baseUnitOf(productId: number): {
  product_unit_id?: number;
  unit_name?: string;
  unit_factor?: number;
} {
  const base = productsDb.find(productId)?.units?.find((u) => u.is_base);
  const name = base ? unitsDb.find(base.unit_id)?.name : undefined;
  return name === undefined || !base ? {} : { product_unit_id: base.id, unit_name: name, unit_factor: 1 };
}

function mainKeyOf(productId: number): string | null {
  const product = productsDb.find(productId);
  if (!product) return null;
  const category = liveCategory(product) as { key: string | null; parent: { key: string | null } | null };
  return category.key ?? category.parent?.key ?? null;
}

function seed() {
  let lineId = 1;
  let paymentId = 1;
  const invoices: FakeInvoice[] = SEEDS.map((row, index) => {
    const id = index + 1;
    const lines = row.lines.map(([productId, quantity, tier, adjusted], position): FakeInvoiceLine => {
      const product = productsDb.find(productId);
      const real = product?.prices[tier] ?? '0.00';
      return {
        id: lineId++,
        product_id: productId,
        product_name: product?.name ?? '',
        category_key: mainKeyOf(productId),
        price_tier: tier,
        quantity,
        returned_quantity: row.returned?.[position] ?? 0,
        real_unit: real,
        adjusted_unit: adjusted ?? real,
        ...baseUnitOf(productId),
      };
    });
    const payments: FakeInvoicePayment[] = row.payment
      ? [
          {
            id: paymentId++,
            usd: row.payment[2] ?? lineSum(lines),
            currency: row.payment[0],
            method: row.payment[1],
            paid_at: row.date,
            received_by: row.seller,
            note: null,
            is_voided: false,
            voided_at: null,
            void_reason: null,
            shared: row.payment[3] ?? false,
          },
        ]
      : [];
    const customer = row.customer;
    return {
      id,
      invoice_number: invoiceNumber(id, row.date),
      status: row.status ?? 'final',
      customer_id: customer,
      seller_id: row.seller,
      // v12 invoice-level tier: what the seller picked on these sample invoices (not derived from the customer).
      price_tier: customer === 107 || customer === 110 ? 'second' : 'first',
      finalized_at: row.date,
      due_date: row.due ?? null,
      notes: row.notes ?? null,
      lines,
      payments,
      reissue: row.reissue ?? { reason: null, replaces: null, replaced_by: null },
      history: row.history ?? [],
    };
  });
  const replaced = invoices[5];
  const returnedLine = replaced?.lines[2];
  const returns: FakeReturn[] =
    replaced && returnedLine
      ? [
          {
            id: 1,
            return_number: 'RET-202612-00001',
            invoice_id: replaced.id,
            processed_by: { id: 2, name: fakeUsers[1]?.name ?? '' },
            returned_at: '2026-12-08T09:05:00+00:00',
            reissued_invoice_id: 7,
            items: [{ line_id: returnedLine.id, quantity: 1 }],
          },
        ]
      : [];
  return { invoices, returns, lineId, paymentId };
}

const state = seed();

/** Sale invoices; `reset()` between tests, after the products (lines copy their names and prices). */
export const invoicesDb = {
  /** Newest first, like the server. */
  all: () => [...state.invoices].sort((a, b) => b.finalized_at.localeCompare(a.finalized_at) || b.id - a.id),
  find: (id: number) => state.invoices.find((invoice) => invoice.id === id) ?? null,
  returnsOf: (invoiceId: number) => state.returns.filter((row) => row.invoice_id === invoiceId),
  nextLineId: () => state.lineId++,
  nextPaymentId: () => state.paymentId++,
  /** Every invoice holding this payment (a shared payment sits on more than one). */
  withPayment: (paymentId: number) =>
    state.invoices.filter((invoice) => invoice.payments.some((payment) => payment.id === paymentId)),
  reset() {
    Object.assign(state, seed());
  },
};
