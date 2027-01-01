import { productsDb } from './products';
import { purchasesDb } from './purchases';

/** `StockMovement` row (docs/api_contract.md §4). `quantity` is signed: sales are negative. */
export interface FakeStockMovement {
  id: number;
  product_id: number;
  user: { id: number; name: string };
  quantity: number;
  type: 'sale' | 'return' | 'purchase' | 'adjustment' | 'import';
  source: 'manual' | 'purchase' | 'invoice' | 'ai';
  invoice_id: number | null;
  purchase_invoice_id: number | null;
  note: string | null;
  created_at: string;
}

const ADMIN = { id: 1, name: 'المدير العام' };
const WORKER = { id: 3, name: 'سامر (وركر)' };

/**
 * Seed: every product gets an opening balance; a few products also have sales, so the current
 * stock is the sum of its movements (as on the server).
 */
function seed(): FakeStockMovement[] {
  const rows: FakeStockMovement[] = [];
  let id = 1;
  const purchases = purchasesDb.all();
  // Quantities still in stock from seeded (final) purchases come out of the opening balance.
  const bought = (productId: number) =>
    purchases
      .filter((purchase) => purchase.status === 'final')
      .flatMap((purchase) => purchase.lines)
      .filter((line) => line.product_id === productId)
      .reduce((total, line) => total + line.quantity, 0);
  for (const product of productsDb.all()) {
    const sold = product.id % 3 === 0 ? 0 : (product.id % 4) + 1;
    rows.push({
      id: id++,
      product_id: product.id,
      user: ADMIN,
      quantity: product.stock_quantity + (product.reserved_quantity ?? 0) + sold * 2 - bought(product.id),
      type: 'purchase',
      source: 'manual',
      invoice_id: null,
      purchase_invoice_id: null,
      note: 'رصيد افتتاحي',
      created_at: '2026-11-01T08:00:00+00:00',
    });
    for (const [index, day] of [
      ['0', '2026-12-08'],
      ['1', '2026-12-14'],
    ] as const) {
      if (sold === 0) continue;
      const invoiceId = product.id * 10 + Number(index);
      rows.push({
        id: id++,
        product_id: product.id,
        user: WORKER,
        quantity: -sold,
        type: 'sale',
        source: 'invoice',
        invoice_id: invoiceId,
        purchase_invoice_id: null,
        note: `فاتورة INV-202612-${String(invoiceId).padStart(5, '0')}`,
        created_at: `${day}T10:30:00+00:00`,
      });
    }
  }
  // One product also has a return and a correction (they cancel out, so its stock stays the same).
  rows.push(
    {
      id: id++,
      product_id: 1,
      user: WORKER,
      quantity: 1,
      type: 'return',
      source: 'invoice',
      invoice_id: 10,
      purchase_invoice_id: null,
      note: 'مرتجع من الفاتورة INV-202612-00010',
      created_at: '2026-12-09T10:00:00+00:00',
    },
    {
      id: id++,
      product_id: 1,
      user: ADMIN,
      quantity: -1,
      type: 'adjustment',
      source: 'manual',
      invoice_id: null,
      purchase_invoice_id: null,
      note: 'عبوة مكسورة',
      created_at: '2026-12-11T09:00:00+00:00',
    },
  );
  for (const purchase of [...purchases].reverse()) {
    for (const line of purchase.lines) {
      const base = {
        product_id: line.product_id,
        type: 'purchase' as const,
        source: 'purchase' as const,
        invoice_id: null,
        purchase_invoice_id: purchase.id,
      };
      rows.push({
        ...base,
        id: id++,
        user: purchase.user,
        quantity: line.quantity,
        note: `فاتورة شراء ${purchase.purchase_number}`,
        created_at: purchase.created_at,
      });
      if (purchase.cancelled_at !== null && purchase.cancelled_by !== null) {
        rows.push({
          ...base,
          id: id++,
          user: purchase.cancelled_by,
          quantity: -line.quantity,
          note: `إلغاء فاتورة شراء ${purchase.purchase_number}`,
          created_at: purchase.cancelled_at,
        });
      }
    }
  }
  return rows;
}

const state = { rows: seed() };

const rows = () => state.rows;

/** Stock movements; `reset()` between tests, after the products (it is seeded from them). */
export const stockMovementsDb = {
  /** Newest first, like the server. */
  forProduct: (productId: number | null) =>
    rows()
      .filter((row) => productId === null || row.product_id === productId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id),
  /** Records a movement and changes the product's stock by `quantity`. */
  record(movement: Omit<FakeStockMovement, 'id'>): FakeStockMovement {
    const all = rows();
    const created = { ...movement, id: Math.max(0, ...all.map((row) => row.id)) + 1 };
    all.push(created);
    const product = productsDb.find(movement.product_id);
    if (product)
      productsDb.update(product.id, { stock_quantity: product.stock_quantity + movement.quantity });
    return created;
  },
  reset() {
    state.rows = seed();
  },
};
