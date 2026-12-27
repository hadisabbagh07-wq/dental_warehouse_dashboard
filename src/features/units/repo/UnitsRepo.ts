import type { Unit, UnitRequest } from '../api/schemas';

/** Units of measure (proposed v15). Fake-only until v15 ships (`capabilities.units`). */
export interface UnitsRepo {
  list(signal?: AbortSignal): Promise<Unit[]>;
  create(request: UnitRequest): Promise<{ data: Unit; message: string }>;
  update(id: number, request: Partial<UnitRequest>): Promise<{ data: Unit; message: string }>;
  remove(id: number): Promise<{ data: null; message: string }>;
}
