/**
 * Fake customers (dev, e2e and tests only). v12 shape plus the target `type` (handoff [10]).
 * Debts, balances and credit are worked out from the invoices (src/fake/ledger.ts), never stored here,
 * except `credit_usd`: store credit left by returns and over-payments.
 */
export type CustomerType = 'student' | 'doctor' | 'pharmacist' | 'public' | 'lab';

export interface FakeCustomer {
  id: number;
  name: string;
  shop_name: string | null;
  price_tier: 'first' | 'second';
  phone: string;
  type: CustomerType;
  address: string | null;
  notes: string | null;
  created_at: string;
  /** Store credit in USD (2 dp). */
  credit_usd: string;
}

export const CUSTOMER_TYPE_LABEL: Record<CustomerType, string> = {
  doctor: 'طبيب',
  student: 'طالب',
  pharmacist: 'صيدلي',
  lab: 'مخبر',
  public: 'عموم',
};

export const PRICE_TIER_LABEL = { first: 'السعر الأول', second: 'السعر الثاني' } as const;

/** Students and the public buy at the second price (until [10] lets the type decide). */
export const tierOfType = (type: CustomerType): 'first' | 'second' =>
  type === 'student' || type === 'public' ? 'second' : 'first';

type Row = [
  id: number,
  name: string,
  shop: string | null,
  phone: string,
  type: CustomerType,
  address: string | null,
  credit?: string | undefined,
  notes?: string,
];

const ROWS: Row[] = [
  [100, 'صيدلية الحياة', 'صيدلية الحياة', '0933111222', 'pharmacist', 'دمشق، المزة'],
  [101, 'د. ليلى حداد', 'عيادة حداد للأسنان', '0944222333', 'doctor', 'دمشق، أبو رمانة', '15.00'],
  [102, 'مركز الابتسامة', 'مركز الابتسامة لطب الأسنان', '0955333444', 'doctor', 'دمشق، الشعلان'],
  [103, 'عيادة النور', null, '0966444555', 'doctor', 'ريف دمشق، جرمانا', undefined, 'يدفع آخر الشهر.'],
  [104, 'مخبر الشفاء', 'مخبر الشفاء للتحاليل', '0977555666', 'lab', 'دمشق، باب توما'],
  [107, 'أحمد الخطيب', null, '0922888999', 'student', null, undefined, 'طالب سنة رابعة طب أسنان.'],
  [110, 'رنا العلي', null, '0955121212', 'public', null],
  [111, 'صيدلية الشام', 'صيدلية الشام المركزية', '0944000111', 'pharmacist', 'حمص، الإنشاءات'],
];

function seed(): FakeCustomer[] {
  return ROWS.map(([id, name, shop, phone, type, address, credit, notes], index) => ({
    id,
    name,
    shop_name: shop,
    price_tier: tierOfType(type),
    phone,
    type,
    address,
    notes: notes ?? null,
    created_at: `2026-10-${String(index + 1).padStart(2, '0')}T09:00:00+00:00`,
    credit_usd: credit ?? '0.00',
  }));
}

const state = { customers: seed(), nextId: 120 };

export const customersDb = {
  /** Newest first, like the server. */
  all: () => [...state.customers].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id),
  find: (id: number | null) =>
    id === null ? null : (state.customers.find((customer) => customer.id === id) ?? null),
  create(fields: Omit<FakeCustomer, 'id' | 'created_at' | 'credit_usd'>, now: string): FakeCustomer {
    const customer = { ...fields, id: state.nextId++, created_at: now, credit_usd: '0.00' };
    state.customers.push(customer);
    return customer;
  },
  remove(id: number) {
    state.customers = state.customers.filter((customer) => customer.id !== id);
  },
  reset() {
    state.customers = seed();
    state.nextId = 120;
  },
};

export const customerById = (id: number | null) => customersDb.find(id);
