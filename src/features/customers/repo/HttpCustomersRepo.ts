import { z } from 'zod';
import { capabilities } from '@/app/capabilities';
import type { ApiClient } from '@/core/api';
import { paymentPageSchema } from '@/features/debts/api/schemas';
import { customerEndpoints as paths } from '../api/endpoints';
import {
  accountSchema,
  type CustomerFilters,
  customerPageSchema,
  type CustomerRequest,
  customerRequestSchema,
  customerSchema,
} from '../api/schemas';
import type { CustomersRepo } from './CustomersRepo';

export const CUSTOMERS_PER_PAGE = 15;

/** Query params of `GET /customers`. Type ([10]) and debt (BF-37) only where the server has them. */
export function customerListParams(filters: CustomerFilters) {
  return {
    page: filters.page,
    per_page: CUSTOMERS_PER_PAGE,
    ...(filters.search === '' ? {} : { search: filters.search }),
    ...(capabilities.customerType && filters.type !== 'all' ? { type: filters.type } : {}),
    ...(capabilities.customerDebt && filters.debt !== 'all'
      ? { has_debt: filters.debt === 'with' ? 1 : 0 }
      : {}),
  };
}

/** Never sends `type` to a server that refuses it ([10]); it then keeps its default price tier. */
const body = (request: CustomerRequest) => {
  const parsed = customerRequestSchema.parse(request);
  if (capabilities.customerType) return parsed;
  const { name, shop_name, phone, address, notes } = parsed;
  return { name, shop_name, phone, address, notes };
};

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

export class HttpCustomersRepo implements CustomersRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  list(filters: CustomerFilters, signal?: AbortSignal) {
    return this.#client.get(paths.list, {
      schema: customerPageSchema,
      params: customerListParams(filters),
      ...withSignal(signal),
    });
  }

  get(id: number, signal?: AbortSignal) {
    return this.#client.get(paths.one(id), { schema: customerSchema, ...withSignal(signal) });
  }

  create(request: CustomerRequest) {
    return this.#client.postWithMessage(paths.list, { schema: customerSchema, body: body(request) });
  }

  update(id: number, request: CustomerRequest) {
    return this.#client.putWithMessage(paths.one(id), { schema: customerSchema, body: body(request) });
  }

  remove(id: number) {
    return this.#client.deleteWithMessage(paths.one(id), { schema: z.null() });
  }

  account(id: number, signal?: AbortSignal) {
    return this.#client.get(paths.account(id), { schema: accountSchema, ...withSignal(signal) });
  }

  payments(id: number, page: number, signal?: AbortSignal) {
    return this.#client.get(paths.payments(id), {
      schema: paymentPageSchema,
      params: { page, per_page: 15 },
      ...withSignal(signal),
    });
  }
}
