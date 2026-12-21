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

export type FakeProductCategory = ReturnType<typeof subcategory> | ReturnType<typeof mainCategory>;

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

/** A product category by id (main or sub), as `Product.category`. */
export function categoryById(id: number): FakeProductCategory | null {
  const main = Object.values(M).find((c) => c.id === id);
  if (main) return mainCategory(main);
  return SUBCATEGORIES.find((c) => c.id === id) ?? null;
}
