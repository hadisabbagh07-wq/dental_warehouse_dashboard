import { describe, expect, it } from 'vitest';
import { categoryFormSchema, emptySubcategoryForm, formToCreate, formToUpdate } from './category-form-schema';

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
});
