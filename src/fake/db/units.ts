/**
 * Fake units of measure (proposed v15, Saleh 2026-12-27). Products point to them by `unit_id`
 * in `FakeProduct.units`; the base unit has factor 1, and stock and cost are in the base unit.
 */
export interface FakeUnit {
  id: number;
  name: string;
  is_active: boolean;
}

const seed = (): FakeUnit[] => [
  { id: 1, name: 'قطعة', is_active: true },
  { id: 2, name: 'علبة', is_active: true },
  { id: 3, name: 'كرتونة', is_active: true },
  { id: 4, name: 'شريط', is_active: true },
  { id: 5, name: 'زوج', is_active: true },
  { id: 6, name: 'ظرف', is_active: false },
];

const state = { units: seed(), nextId: 7 };

export const unitsDb = {
  all: (): FakeUnit[] => state.units,
  find: (id: number): FakeUnit | null => state.units.find((u) => u.id === id) ?? null,
  nameTaken: (name: string, exceptId?: number) =>
    state.units.some((u) => u.name === name && u.id !== exceptId),
  add(name: string): FakeUnit {
    const unit = { id: state.nextId, name, is_active: true };
    state.nextId += 1;
    state.units.push(unit);
    return unit;
  },
  update(id: number, changes: Partial<Omit<FakeUnit, 'id'>>): FakeUnit | null {
    const unit = unitsDb.find(id);
    if (unit) Object.assign(unit, changes);
    return unit;
  },
  remove(id: number) {
    state.units = state.units.filter((u) => u.id !== id);
  },
  reset() {
    state.units = seed();
    state.nextId = 7;
  },
};
