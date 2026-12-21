/**
 * Fake products (dev, e2e and tests). Names and stock follow the Option B design. Prices use
 * the decided D2 shape (`first`/`second`/`cost`, fake-only until BF-29), in USD with SYP at 13,000.
 */
export interface FakeProduct {
  id: number;
  name: string;
  product_code: string;
  manufacturer: string;
  barcode: string | null;
  category: { id: number; name: string; parent: { id: number; name: string } | null };
  /** USD text; SYP is derived at 13,000 when serialised. */
  prices: { first: string; second: string; cost: string };
  stock_quantity: number;
  min_stock_alert: number;
  is_active: boolean;
  created_at: string;
  /** Fake-only bookkeeping for "منتجات راكدة" (BF-21); null = never sold. */
  last_sold_at: string | null;
}

const DENTAL = { id: 1, name: 'أسنان', parent: null };
const PHARMACY = { id: 2, name: 'صيدلية', parent: null };
const HUMAN = { id: 3, name: 'بشري', parent: null };
const sub = (id: number, name: string, parent: { id: number; name: string }) => ({ id, name, parent });

const rows: [
  string,
  string,
  string,
  ReturnType<typeof sub>,
  [string, string, string],
  number,
  number,
  string | null,
][] = [
  [
    'كومبوزيت ضوئي فيلتك Z350',
    'DEN-021',
    '3M',
    sub(11, 'حشوات', DENTAL),
    ['38.00', '42.00', '29.50'],
    6,
    10,
    '2026-12-15T09:00:00+00:00',
  ],
  [
    'باراسيتامول 500 ملغ',
    'PH-001',
    'ابن حيان',
    sub(21, 'مسكنات', PHARMACY),
    ['1.20', '1.50', '0.85'],
    540,
    100,
    '2026-12-16T06:30:00+00:00',
  ],
  [
    'قفازات طبية لاتكس',
    'PH-114',
    'ميديكال',
    sub(22, 'مستهلكات', PHARMACY),
    ['4.80', '5.50', '3.60'],
    300,
    50,
    '2026-12-16T05:10:00+00:00',
  ],
  [
    'سنابل ماسة كروية FG',
    'DEN-087',
    'ديا',
    sub(12, 'سنابل', DENTAL),
    ['2.40', '2.90', '1.70'],
    210,
    40,
    '2026-12-14T08:00:00+00:00',
  ],
  [
    'إبر تخدير 27G',
    'DEN-114',
    'تيرومو',
    sub(13, 'تخدير', DENTAL),
    ['9.50', '11.00', '7.20'],
    4,
    20,
    '2026-12-13T08:00:00+00:00',
  ],
  [
    'مادة طبع سيليكون',
    'DEN-090',
    'زرماك',
    sub(14, 'مواد طبع', DENTAL),
    ['21.00', '24.00', '15.50'],
    7,
    15,
    '2026-12-10T08:00:00+00:00',
  ],
  [
    'كمامات جراحية',
    'PH-203',
    'ميديكال',
    sub(22, 'مستهلكات', PHARMACY),
    ['3.10', '3.80', '2.30'],
    9,
    30,
    '2026-12-12T08:00:00+00:00',
  ],
  [
    'كومبوزيت لون A2',
    'DEN-022',
    '3M',
    sub(11, 'حشوات', DENTAL),
    ['36.00', '40.00', '28.00'],
    6,
    10,
    '2026-12-11T08:00:00+00:00',
  ],
  [
    'جهاز تبييض محمول',
    'DEN-301',
    'فيلبس',
    sub(15, 'أجهزة', DENTAL),
    ['180.00', '210.00', '140.00'],
    3,
    1,
    '2026-08-20T08:00:00+00:00',
  ],
  [
    'حشوة مؤقتة لون A1',
    'DEN-030',
    'ديا',
    sub(11, 'حشوات', DENTAL),
    ['6.00', '7.00', '4.40'],
    22,
    5,
    '2026-09-13T08:00:00+00:00',
  ],
  [
    'شاش معقم 10×10',
    'HU-010',
    'ميديكال',
    sub(31, 'ضماد', HUMAN),
    ['0.90', '1.10', '0.60'],
    40,
    10,
    '2026-10-06T08:00:00+00:00',
  ],
  ['مرهم بانثينول', 'HU-044', 'ابن حيان', sub(32, 'مراهم', HUMAN), ['2.20', '2.70', '1.60'], 15, 5, null],
];

export const fakeProducts: readonly FakeProduct[] = rows.map(
  ([name, code, manufacturer, category, [first, second, cost], stock, min, lastSold], index) => ({
    id: index + 1,
    name,
    product_code: code,
    manufacturer,
    barcode: null,
    category,
    prices: { first, second, cost },
    stock_quantity: stock,
    min_stock_alert: min,
    is_active: true,
    created_at: '2026-06-01T08:00:00+00:00',
    last_sold_at: lastSold,
  }),
);

export const isLowStock = (p: FakeProduct) => p.stock_quantity <= p.min_stock_alert;
