import { z } from 'zod';
import type { ApiClient } from '@/core/api';
import { unitEndpoints as paths } from '../api/endpoints';
import { type UnitRequest, unitListSchema, unitRequestSchema, unitSchema } from '../api/schemas';
import type { UnitsRepo } from './UnitsRepo';

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

export class HttpUnitsRepo implements UnitsRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  list(signal?: AbortSignal) {
    return this.#client.get(paths.list, { schema: unitListSchema, ...withSignal(signal) });
  }

  create(request: UnitRequest) {
    return this.#client.postWithMessage(paths.list, {
      schema: unitSchema,
      body: unitRequestSchema.parse(request),
    });
  }

  update(id: number, request: Partial<UnitRequest>) {
    return this.#client.patchWithMessage(paths.one(id), {
      schema: unitSchema,
      body: unitRequestSchema.partial().parse(request),
    });
  }

  remove(id: number) {
    return this.#client.deleteWithMessage(paths.one(id), { schema: z.null() });
  }
}
