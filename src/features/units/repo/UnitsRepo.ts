import type { Unit, UnitRequest } from '../api/schemas';

/** Units of measure (v15 §7): list, add, rename, activate / deactivate. No delete in v15. */
export interface UnitsRepo {
  list(signal?: AbortSignal): Promise<Unit[]>;
  create(request: UnitRequest): Promise<{ data: Unit; message: string }>;
  update(id: number, request: Partial<UnitRequest>): Promise<{ data: Unit; message: string }>;
}
