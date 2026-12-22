import { productsDb } from './products';

/** `StockMovement` row (docs/api_contract.md §4). `quantity` is signed: sales are negative. */
export interface FakeStockMovement {
  id: number;
  product_id: number;
  user: { id: number; name: string };
  quantity: number;
  type: 'purchase' | 'sale';
  source: 'manual' | 'purchase' | 'invoice';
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
  for (const product of productsDb.all()) {
    const sold = product.id % 3 === 0 ? 0 : (product.id % 4) + 1;
    rows.push({
      id: id++,
      product_id: product.id,
      user: ADMIN,
      quantity: product.stock_quantity + sold * 2,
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
