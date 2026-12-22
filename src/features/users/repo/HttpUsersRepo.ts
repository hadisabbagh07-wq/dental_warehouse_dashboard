import type { ApiClient } from '@/core/api';
import { userEndpoints as paths } from '../api/endpoints';
import {
  type CreateUserRequest,
  createUserRequestSchema,
  passwordRequestSchema,
  type UpdateUserRequest,
  updateUserRequestSchema,
  userPageSchema,
  userSchema,
} from '../api/schemas';
import type { UsersRepo } from './UsersRepo';

export const USERS_PER_PAGE = 15;

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

export class HttpUsersRepo implements UsersRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  list(page: number, signal?: AbortSignal) {
    return this.#client.get(paths.list, {
      schema: userPageSchema,
      params: { page, per_page: USERS_PER_PAGE },
      ...withSignal(signal),
    });
  }

  create(request: CreateUserRequest) {
    return this.#client.postWithMessage(paths.list, {
      schema: userSchema,
      body: createUserRequestSchema.parse(request),
    });
  }

  update(id: number, request: UpdateUserRequest) {
    return this.#client.putWithMessage(paths.one(id), {
      schema: userSchema,
      body: updateUserRequestSchema.parse(request),
    });
  }

  setPassword(id: number, password: string) {
    return this.#client.postWithMessage(paths.password(id), {
      schema: userSchema,
      body: passwordRequestSchema.parse({ password }),
    });
  }
}
