import type { LoginRequest, LoginResult, User } from '../api/schemas';

export interface AuthRepo {
  login(request: LoginRequest): Promise<LoginResult>;
  me(signal?: AbortSignal): Promise<User>;
  /** Revokes the current token, or `token` when given (a login we reject). */
  logout(token?: string): Promise<void>;
}
