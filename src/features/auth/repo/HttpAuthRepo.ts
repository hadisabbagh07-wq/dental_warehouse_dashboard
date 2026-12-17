import type { ApiClient } from '@/core/api';
import { authEndpoints } from '../api/endpoints';
import {
  type LoginRequest,
  loginRequestSchema,
  loginResultSchema,
  nullDataSchema,
  userSchema,
} from '../api/schemas';
import type { AuthRepo } from './AuthRepo';

export class HttpAuthRepo implements AuthRepo {
  readonly #client: ApiClient;

  constructor(client: ApiClient) {
    this.#client = client;
  }

  login(request: LoginRequest) {
    return this.#client.post(authEndpoints.login, {
      schema: loginResultSchema,
      body: loginRequestSchema.parse(request),
      // 401 here means wrong email/password, not an expired session.
      skipUnauthorizedHandler: true,
    });
  }

  me(signal?: AbortSignal) {
    return this.#client.get(authEndpoints.me, { schema: userSchema, ...(signal ? { signal } : {}) });
  }

  async logout(token?: string) {
    await this.#client.post(authEndpoints.logout, {
      schema: nullDataSchema,
      skipUnauthorizedHandler: true,
      ...(token === undefined ? {} : { token }),
    });
  }
}
