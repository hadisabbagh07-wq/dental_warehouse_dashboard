/**
 * Fake customers (dev, e2e and tests only). Ids and names match the debtors in `debts.ts`.
 * v12 shape plus the target `type` (handoff [10]).
 */
export interface FakeCustomer {
  id: number;
  name: string;
  shop_name: string | null;
  price_tier: 'first' | 'second';
  phone: string;
  type: 'student' | 'doctor' | 'pharmacist' | 'public' | 'lab';
}

export const fakeCustomers: readonly FakeCustomer[] = [
  {
    id: 100,
    name: 'صيدلية الحياة',
    shop_name: 'صيدلية الحياة',
    price_tier: 'first',
    phone: '0933111222',
    type: 'pharmacist',
  },
  {
    id: 101,
    name: 'د. ليلى حداد',
    shop_name: 'عيادة حداد للأسنان',
    price_tier: 'first',
    phone: '0944222333',
    type: 'doctor',
  },
  {
    id: 102,
    name: 'مركز الابتسامة',
    shop_name: 'مركز الابتسامة لطب الأسنان',
    price_tier: 'first',
    phone: '0955333444',
    type: 'doctor',
  },
  { id: 103, name: 'عيادة النور', shop_name: null, price_tier: 'first', phone: '0966444555', type: 'doctor' },
  {
    id: 104,
    name: 'مخبر الشفاء',
    shop_name: 'مخبر الشفاء للتحاليل',
    price_tier: 'first',
    phone: '0977555666',
    type: 'lab',
  },
  {
    id: 107,
    name: 'أحمد الخطيب',
    shop_name: null,
    price_tier: 'second',
    phone: '0922888999',
    type: 'student',
  },
  { id: 110, name: 'رنا العلي', shop_name: null, price_tier: 'second', phone: '0955121212', type: 'public' },
];

export const PRICE_TIER_LABEL = { first: 'السعر الأول', second: 'السعر الثاني' } as const;

export const customerById = (id: number | null) =>
  id === null ? null : (fakeCustomers.find((customer) => customer.id === id) ?? null);
