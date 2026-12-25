import { describe, expect, it } from 'vitest';
import {
  categoryFormSchema,
  categoryToForm,
  emptyMainCategoryForm,
  emptySubcategoryForm,
  formToCreate,
  formToUpdate,
} from './category-form-schema';

describe('category form', () => {
  it('requires a name, and a whole sort order when editing', () => {
    const edit = categoryFormSchema('edit').safeParse({ ...emptySubcategoryForm(3), sort_order: '' });
    expect(edit.success).toBe(false);
    expect(new Set(edit.error?.issues.map((i) => i.path[0]))).toEqual(new Set(['name', 'sort_order']));
    expect(categoryFormSchema('create').safeParse({ ...emptySubcategoryForm(3), name: 'x' }).success).toBe(
      true,
    );
    expect(
      categoryFormSchema('create').safeParse({ ...emptySubcategoryForm(3), name: 'x', sort_order: '1.5' })
        .success,
    ).toBe(false);
  });

  it('accepts Arabic digits for the sort order and trims the text', () => {
    const values = categoryFormSchema('edit').parse({
      name: '  حشوات ',
      description: ' ',
      sort_order: '١٢',
      parent_id: '3',
      is_active: false,
      first_price_label: '',
      second_price_label: '',
    });
    expect(formToUpdate(values, 'sub')).toEqual({
      name: 'حشوات',
      parent_id: 3,
      description: null,
      sort_order: 12,
      is_active: false,
    });
    expect(formToUpdate(values, 'main')).not.toHaveProperty('parent_id');
  });

  it('creates with parent_id and leaves out empty optional fields', () => {
    const values = categoryFormSchema('create').parse({ ...emptySubcategoryForm(5), name: 'ركبة' });
    expect(formToCreate(values)).toEqual({ name: 'ركبة', parent_id: 5 });
    const full = categoryFormSchema('create').parse({
      ...emptySubcategoryForm(5),
      name: 'ركبة',
      description: 'د',
      sort_order: '0',
    });
    expect(formToCreate(full)).toEqual({ name: 'ركبة', parent_id: 5, description: 'د', sort_order: 0 });
  });

  it('requires both price names on a main category (v14) and sends them trimmed', () => {
    const empty = categoryFormSchema('create', 'main').safeParse(emptyMainCategoryForm);
    expect(empty.success).toBe(false);
    const paths = empty.error?.issues.map((issue) => issue.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['name', 'first_price_label', 'second_price_label']));
    const values = categoryFormSchema('create', 'main').parse({
      ...emptyMainCategoryForm,
      name: ' تجميل ',
      first_price_label: ' صالون ',
      second_price_label: 'عموم',
    });
    expect(formToCreate(values)).toEqual({
      name: 'تجميل',
      first_price_label: 'صالون',
      second_price_label: 'عموم',
    });
    expect(formToUpdate({ ...values, sort_order: '7' }, 'main')).toEqual({
      name: 'تجميل',
      description: null,
      sort_order: 7,
      is_active: true,
      first_price_label: 'صالون',
      second_price_label: 'عموم',
    });
  });

  it('opens a main category with its server labels, else the key names', () => {
    const base = {
      id: 1,
      key: 'human',
      name: 'بشري',
      description: null,
      sort_order: 1,
      is_active: true,
      products_count: 0,
      first_price_label: '',
      second_price_label: ' ',
      subcategories: [],
    };
    expect(categoryToForm(base, null)).toMatchObject({
      first_price_label: 'طبيب',
      second_price_label: 'عموم',
    });
    expect(
      categoryToForm({ ...base, key: null, first_price_label: 'صالون', second_price_label: 'زبون' }, null),
    ).toMatchObject({ first_price_label: 'صالون', second_price_label: 'زبون' });
  });
});
