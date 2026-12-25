/** Fake categories: the six fixed main categories of Postman v12 (ids and names as seeded there). */
export interface FakeMainCategory {
  id: number;
  key: 'human' | 'labs' | 'dental' | 'pharmacists' | 'braces' | 'medical_devices';
  name: string;
}

export const MAIN_CATEGORIES = {
  human: { id: 1, key: 'human', name: 'بشري' },
  labs: { id: 2, key: 'labs', name: 'مخابر' },
  dental: { id: 3, key: 'dental', name: 'أسنان' },
  pharmacists: { id: 4, key: 'pharmacists', name: 'صيادلة' },
  braces: { id: 5, key: 'braces', name: 'مشدات' },
  medical_devices: { id: 6, key: 'medical_devices', name: 'أجهزة طبية' },
} as const satisfies Record<FakeMainCategory['key'], FakeMainCategory>;

/** `Product.category` for a subcategory (v12: `key: null`, the main key is on `parent`). */
export const subcategory = (id: number, name: string, main: FakeMainCategory) => ({
  id,
  key: null,
  name,
  parent: { id: main.id, key: main.key, name: main.name },
});

/** `Product.category` for a product filed directly under a main category (v12: `parent: null`). */
export const mainCategory = (main: FakeMainCategory) => ({
  id: main.id,
  key: main.key,
  name: main.name,
  parent: null,
});

/** `Product.category`: a new main category (v14) has `key: null`, and so does `parent.key` under it. */
export interface FakeProductCategory {
  id: number;
  key: string | null;
  name: string;
  parent: { id: number; key: string | null; name: string } | null;
}

const M = MAIN_CATEGORIES;

/** Every subcategory the fake products use, in display order per main category. */
export const SUBCATEGORIES = [
  subcategory(31, 'ضماد', M.human),
  subcategory(32, 'مراهم', M.human),
  subcategory(41, 'أنابيب وعينات', M.labs),
  subcategory(11, 'حشوات', M.dental),
  subcategory(12, 'سنابل', M.dental),
  subcategory(13, 'تخدير', M.dental),
  subcategory(14, 'مواد طبع', M.dental),
  subcategory(15, 'أجهزة', M.dental),
  subcategory(21, 'مسكنات', M.pharmacists),
  subcategory(22, 'مستهلكات', M.pharmacists),
  subcategory(51, 'مشدات الظهر', M.braces),
  subcategory(61, 'أجهزة قياس', M.medical_devices),
] as const;

export interface FakeCategoryRow {
  id: number;
  /** Main categories only; `null` on subcategories. */
  key: FakeMainCategory['key'] | null;
  name: string;
  /** `null` on main categories. */
  parent_id: number | null;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  /** v14, main categories: the two price names. Unset on the six seeded ones = the key table. */
  first_price_label?: string;
  second_price_label?: string;
}

const SEEDED = '2026-06-01T08:00:00+00:00';

/** Descriptions of the six main categories as seeded in Postman v12. */
const MAIN_DESCRIPTIONS: Record<FakeMainCategory['key'], string> = {
  human: 'مستلزمات وأدوية الطب البشري',
  labs: 'مستلزمات المخابر والتحاليل',
  dental: 'مستلزمات طب الأسنان',
  pharmacists: 'منتجات الصيدليات',
  braces: 'مشدات ودعامات طبية',
  medical_devices: 'أجهزة قياس وأجهزة طبية',
};

function seedRows(): FakeCategoryRow[] {
  const mains = Object.values(M).map((main, index): FakeCategoryRow => ({
    id: main.id,
    key: main.key,
    name: main.name,
    parent_id: null,
    description: MAIN_DESCRIPTIONS[main.key],
    sort_order: index + 1,
    is_active: true,
    created_at: SEEDED,
  }));
  const subs = SUBCATEGORIES.map((sub): FakeCategoryRow => ({
    id: sub.id,
    key: null,
    name: sub.name,
    parent_id: sub.parent.id,
    description: null,
    sort_order: SUBCATEGORIES.filter((s) => s.parent.id === sub.parent.id).indexOf(sub) + 1,
    is_active: true,
    created_at: SEEDED,
  }));
  return [...mains, ...subs];
}

let rows = seedRows();

const bySort = (a: FakeCategoryRow, b: FakeCategoryRow) => a.sort_order - b.sort_order || a.id - b.id;

/** Mutable categories table (two levels: main → subcategory), reset between tests. */
export const categoriesDb = {
  find: (id: number) => rows.find((row) => row.id === id) ?? null,
  mains: () => rows.filter((row) => row.parent_id === null).sort(bySort),
  childrenOf: (id: number) => rows.filter((row) => row.parent_id === id).sort(bySort),
  nextId: () => Math.max(...rows.map((row) => row.id)) + 1,
  add(row: FakeCategoryRow) {
    rows.push(row);
  },
  update(id: number, changes: Partial<Omit<FakeCategoryRow, 'id' | 'key'>>) {
    rows = rows.map((row) => (row.id === id ? { ...row, ...changes } : row));
  },
  remove(id: number) {
    rows = rows.filter((row) => row.id !== id);
  },
  reset() {
    rows = seedRows();
  },
};

/** A product category by id (main or sub), as `Product.category`, with its current names. */
export function categoryById(id: number): FakeProductCategory | null {
  const row = categoriesDb.find(id);
  if (!row) return null;
  if (row.parent_id === null) {
    return { id: row.id, key: row.key, name: row.name, parent: null };
  }
  const parent = categoriesDb.find(row.parent_id);
  if (!parent) return null;
  return {
    id: row.id,
    key: null,
    name: row.name,
    parent: { id: parent.id, key: parent.key, name: parent.name },
  };
}
