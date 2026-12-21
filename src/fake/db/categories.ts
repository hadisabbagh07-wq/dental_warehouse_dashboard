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

export type FakeProductCategory = ReturnType<typeof subcategory>;
