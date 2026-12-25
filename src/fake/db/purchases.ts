import { productsDb } from './products';

/**
 * Fake purchase invoices (docs/api_contract.md §5). Amounts are USD text with 2 decimals; the
 * handlers derive SYP at FAKE_RATE (133) and every total (fakes may compute, real code never does).
 */
export interface FakePurchaseLine {
  id: number;
  product_id: number;
  quantity: number;
  /** USD text, e.g. "29.50". */
  unit_cost: string;
  /** The product's cost before this purchase (restored on cancel if unchanged since). */
  previous_cost: string;
}

export interface FakePurchase {
  id: number;
  purchase_number: string;
  status: 'final' | 'cancelled';
  supplier_name: string;
  supplier_invoice_number: string | null;
  purchased_at: string;
  currency: 'usd' | 'syp';
  notes: string | null;
  user: { id: number; name: string };
  cancelled_by: { id: number; name: string } | null;
  cancelled_at: string | null;
  created_at: string;
  lines: FakePurchaseLine[];
}

const ADMIN = { id: 1, name: 'المدير العام' };
const RECEPTION = { id: 2, name: 'ريم (الريسبشن)' };

/** A seeded line bought at the product's current cost (so the seed changes no price). */
function line(id: number, productId: number, quantity: number): FakePurchaseLine {
  const cost = productsDb.find(productId)?.prices.cost ?? '0.00';
  return { id, product_id: productId, quantity, unit_cost: cost, previous_cost: cost };
}

function seed(): FakePurchase[] {
  return [
    {
      id: 1,
      purchase_number: 'PUR-202612-00001',
      status: 'final',
      supplier_name: 'شركة الأمل للتجهيزات الطبية',
      supplier_invoice_number: 'A-7781',
      purchased_at: '2026-12-02',
      currency: 'usd',
      notes: 'بضاعة الشهر',
      user: RECEPTION,
      cancelled_by: null,
      cancelled_at: null,
      created_at: '2026-12-02T09:15:00+00:00',
      lines: [line(1, 2, 200), line(2, 3, 100)],
    },
    {
      id: 2,
      purchase_number: 'PUR-202612-00002',
      status: 'cancelled',
      supplier_name: 'مستودع الشام',
      supplier_invoice_number: null,
      purchased_at: '2026-12-05',
      currency: 'syp',
      notes: null,
      user: ADMIN,
      cancelled_by: ADMIN,
      cancelled_at: '2026-12-05T12:40:00+00:00',
      created_at: '2026-12-05T11:00:00+00:00',
      lines: [line(3, 1, 10)],
    },
    {
      id: 3,
      purchase_number: 'PUR-202612-00003',
      status: 'final',
      supplier_name: '3M الشرق الأوسط',
      supplier_invoice_number: 'ME-2291',
      purchased_at: '2026-12-10',
      currency: 'usd',
      notes: null,
      user: ADMIN,
      cancelled_by: null,
      cancelled_at: null,
      created_at: '2026-12-10T08:30:00+00:00',
      lines: [line(4, 1, 4), line(5, 8, 4)],
    },
  ];
}

const state = { rows: seed() };

export const purchasesDb = {
  /** Newest first (by `purchased_at`, then id). */
  all: () => [...state.rows].sort((a, b) => b.purchased_at.localeCompare(a.purchased_at) || b.id - a.id),
  find: (id: number) => state.rows.find((row) => row.id === id) ?? null,
  nextId: () => Math.max(0, ...state.rows.map((row) => row.id)) + 1,
  nextLineId: () => Math.max(0, ...state.rows.flatMap((row) => row.lines.map((line) => line.id))) + 1,
  add(row: FakePurchase) {
    state.rows.push(row);
  },
  reset() {
    state.rows = seed();
  },
};
