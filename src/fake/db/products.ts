import { type FakeProductCategory, MAIN_CATEGORIES, mainCategory, subcategory } from './categories';

/**
 * Fake products (dev, e2e and tests). Names and stock follow the Option B design. Prices use
 * the v12 shape (`first`/`second`/`cost`), in USD with SYP at FAKE_RATE (133). Dental: `first` = طبيب,
 * `second` = طالب, and the student price is the lower one (Saleh, 2026-12-22).
 */
export interface FakeProductImage {
  id: number;
  url: string;
  is_primary: boolean;
}

export interface FakeProduct {
  id: number;
  name: string;
  product_code: string;
  /** Null on products imported without a maker (v14, Al-Ameen import). */
  manufacturer: string | null;
  barcode: string | null;
  /** v12 shape: `key` is null on subcategories; the main key is on `parent`. */
  category: FakeProductCategory;
  /** USD text; SYP is derived at FAKE_RATE when serialised. */
  prices: { first: string; second: string; cost: string };
  stock_quantity: number;
  /** v17: held by open sales; undefined = none. */
  reserved_quantity?: number | undefined;
  min_stock_alert: number;
  is_active: boolean;
  created_at: string;
  /** Fake-only bookkeeping for "منتجات راكدة" (BF-21); null = never sold. */
  last_sold_at: string | null;
  description: string | null;
  /** A `data:` URL of the uploaded image, or null. */
  image_url: string | null;
  /** v14: the currency the product is priced in (default USD). */
  price_currency?: 'usd' | 'syp';
  /** v14, `price_currency: syp`: the SYP prices exactly as typed (USD in `prices` follows the rate). */
  syp_prices?: { first: string; second: string; cost: string };
  /** v14 photos in order (up to 6); `image_url` mirrors the primary one. Undefined = from `image_url`. */
  images?: FakeProductImage[];
  /** v14: max discount percents as typed (0–100), null = no limit. */
  max_discount?: { first: string | null; second: string | null };
  /**
   * v15 units (packaging). The base unit (factor 1) uses the product's own prices,
   * barcode and max discount; the others carry their own. Undefined or empty = no units.
   */
  units?: FakeProductUnit[];
  /** Texts printed on the box, for photo recognition only (up to 5). */
  recognition_texts?: string[];
}

export interface FakeProductUnit {
  id: number;
  unit_id: number;
  /** How many base units one of this unit holds (1 for the base unit). */
  factor: number;
  is_base: boolean;
  /** USD text for the extra units; ignored on the base unit. */
  prices?: { first: string; second: string };
  barcode?: string | null;
  max_discount?: { first: string | null; second: string | null };
}

/** Fake units on a few products (ids 2, 3 and 5): not on products whose pages are in snapshots. */
const UNITS: Readonly<Record<number, FakeProductUnit[]>> = {
  // باراسيتامول: شريط → علبة (10 أشرطة) → كرتونة (50 علبة = 500 شريط).
  2: [
    { id: 201, unit_id: 4, factor: 1, is_base: true },
    {
      id: 202,
      unit_id: 2,
      factor: 10,
      is_base: false,
      prices: { first: '11.50', second: '14.00' },
      barcode: '6291000020010',
      max_discount: { first: '5', second: null },
    },
    {
      id: 203,
      unit_id: 3,
      factor: 500,
      is_base: false,
      prices: { first: '550.00', second: '0' },
      barcode: null,
      max_discount: { first: null, second: null },
    },
  ],
  // قفازات: زوج → علبة (50 زوجاً).
  3: [
    { id: 301, unit_id: 5, factor: 1, is_base: true },
    { id: 302, unit_id: 2, factor: 50, is_base: false, prices: { first: '4.60', second: '5.20' } },
  ],
  // إبر تخدير: قطعة → علبة (100 قطعة).
  5: [
    { id: 501, unit_id: 1, factor: 1, is_base: true },
    { id: 502, unit_id: 2, factor: 100, is_base: false, prices: { first: '900.00', second: '800.00' } },
  ],
};

/** Texts printed on the box (photo recognition), on one product only. */
const RECOGNITION_TEXTS: Readonly<Record<number, string[]>> = {
  1: ['Filtek Z350 XT', 'REF 6020A2'],
};

/** v17: quantities held by open sales, on one product only (جهاز قياس ضغط رقمي). */
const RESERVED: Readonly<Record<number, number>> = { 16: 2 };

const DENTAL = MAIN_CATEGORIES.dental;
const PHARMACY = MAIN_CATEGORIES.pharmacists;
const HUMAN = MAIN_CATEGORIES.human;
const sub = subcategory;

type Row = [
  string,
  string,
  string,
  FakeProductCategory,
  [string, string, string],
  number,
  number,
  string | null,
];

const rows: Row[] = [
  [
    'كومبوزيت ضوئي فيلتك Z350',
    'DEN-021',
    '3M',
    sub(11, 'حشوات', DENTAL),
    ['38.00', '34.00', '29.50'],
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
    ['2.40', '2.10', '1.70'],
    210,
    40,
    '2026-12-14T08:00:00+00:00',
  ],
  [
    'إبر تخدير 27G',
    'DEN-114',
    'تيرومو',
    sub(13, 'تخدير', DENTAL),
    ['9.50', '8.50', '7.20'],
    4,
    20,
    '2026-12-13T08:00:00+00:00',
  ],
  [
    'مادة طبع سيليكون',
    'DEN-090',
    'زرماك',
    sub(14, 'مواد طبع', DENTAL),
    ['21.00', '18.50', '15.50'],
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
    ['36.00', '32.00', '28.00'],
    6,
    10,
    '2026-12-11T08:00:00+00:00',
  ],
  [
    'جهاز تبييض محمول',
    'DEN-301',
    'فيلبس',
    sub(15, 'أجهزة', DENTAL),
    ['180.00', '165.00', '140.00'],
    3,
    1,
    '2026-08-20T08:00:00+00:00',
  ],
  [
    'حشوة مؤقتة لون A1',
    'DEN-030',
    'ديا',
    sub(11, 'حشوات', DENTAL),
    ['6.00', '5.20', '4.40'],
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

/**
 * Products with a description (BF-44 fake data: the rest are "بدون وصف"). Not 1, 13, 15 or 17,
 * whose pages are in the e2e snapshots.
 */
const DESCRIBED: ReadonlySet<number> = new Set([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

const toProduct = (
  [name, code, manufacturer, category, [first, second, cost], stock, min, lastSold]: Row,
  index: number,
): FakeProduct => ({
  id: index + 1,
  name,
  product_code: code,
  manufacturer,
  barcode: null,
  description: DESCRIBED.has(index + 1) ? `${name}: يُحفظ في مكان جاف بعيداً عن الحرارة.` : null,
  image_url: null,
  category,
  prices: { first, second, cost },
  stock_quantity: stock,
  min_stock_alert: min,
  is_active: true,
  created_at: '2026-06-01T08:00:00+00:00',
  last_sold_at: lastSold,
  ...(RESERVED[index + 1] ? { reserved_quantity: RESERVED[index + 1] } : {}),
  ...(RECOGNITION_TEXTS[index + 1] ? { recognition_texts: RECOGNITION_TEXTS[index + 1] } : {}),
  ...(UNITS[index + 1] ? { units: UNITS[index + 1] } : {}),
});

/** The products the overview reports are computed from (Phase 1 snapshots depend on them). */
export const fakeProducts: readonly FakeProduct[] = rows.map(toProduct);

const LABS = MAIN_CATEGORIES.labs;
const BRACES = MAIN_CATEGORIES.braces;
const DEVICES = MAIN_CATEGORIES.medical_devices;

/**
 * More catalogue products for the products page (Phase 2): the other main categories, a product
 * filed directly under a main category, and an inactive one. None is low on stock and none has
 * sales, so the overview widgets don't change.
 */
const catalogueRows: Row[] = [
  [
    'أنابيب جمع الدم EDTA',
    'LAB-012',
    'BD',
    sub(41, 'أنابيب وعينات', LABS),
    ['9.00', '10.50', '6.80'],
    120,
    20,
    null,
  ],
  // v14: its second price is not known yet (0 + `missing_prices: ['second']`) → "غير محدد".
  ['شرائح مجهرية زجاجية', 'LAB-020', 'ميديكال', mainCategory(LABS), ['3.50', '0', '2.40'], 80, 10, null],
  [
    'مشد ظهر طبي مقاس L',
    'BR-005',
    'أوبو',
    sub(51, 'مشدات الظهر', BRACES),
    ['18.00', '22.00', '12.50'],
    25,
    5,
    null,
  ],
  [
    'جهاز قياس ضغط رقمي',
    'MD-101',
    'أومرون',
    sub(61, 'أجهزة قياس', DEVICES),
    ['32.00', '38.00', '24.00'],
    14,
    3,
    null,
  ],
  [
    'مقياس حرارة رقمي',
    'MD-110',
    'بيورر',
    sub(61, 'أجهزة قياس', DEVICES),
    ['6.50', '8.00', '4.20'],
    60,
    10,
    null,
  ],
  [
    'خيوط جراحية 3-0',
    'HU-120',
    'إيثيكون',
    sub(31, 'ضماد', MAIN_CATEGORIES.human),
    ['2.80', '3.40', '1.90'],
    90,
    20,
    null,
  ],
];

const catalogue: FakeProduct[] = catalogueRows.map((row, i) => ({
  ...toProduct(row, rows.length + i),
  barcode: `62910000${String(rows.length + i + 1).padStart(5, '0')}`,
  created_at: '2026-11-20T08:00:00+00:00',
  // The last one is inactive (Q13: shown with a "غير نشط" pill).
  is_active: i !== catalogueRows.length - 1,
}));

const seed = (): FakeProduct[] =>
  [...fakeProducts, ...catalogue].map((p) => ({
    ...p,
    prices: { ...p.prices },
    ...(p.units ? { units: p.units.map((u) => ({ ...u })) } : {}),
  }));

const state = { products: seed(), nextId: fakeProducts.length + catalogue.length + 1 };

/** The products page's table (create / edit / delete); `reset()` between tests. */
export const productsDb = {
  all: (): FakeProduct[] => state.products,
  find: (id: number): FakeProduct | null => state.products.find((p) => p.id === id) ?? null,
  codeTaken: (code: string, exceptId?: number) =>
    state.products.some((p) => p.product_code === code && p.id !== exceptId),
  nextId: () => state.nextId,
  add(product: Omit<FakeProduct, 'id'>): FakeProduct {
    const created = { ...product, id: state.nextId };
    state.nextId += 1;
    state.products.push(created);
    return created;
  },
  update(id: number, changes: Partial<Omit<FakeProduct, 'id'>>): FakeProduct | null {
    const product = productsDb.find(id);
    if (!product) return null;
    Object.assign(product, changes);
    return product;
  },
  remove(id: number): boolean {
    const before = state.products.length;
    state.products = state.products.filter((p) => p.id !== id);
    return state.products.length < before;
  },
  reset() {
    state.products = seed();
    state.nextId = fakeProducts.length + catalogue.length + 1;
  },
};

export const isLowStock = (p: FakeProduct) => p.stock_quantity <= p.min_stock_alert;
