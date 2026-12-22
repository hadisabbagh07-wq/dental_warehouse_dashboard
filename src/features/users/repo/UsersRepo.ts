import type { CreateUserRequest, UpdateUserRequest, User, UserPage } from '../api/schemas';

export interface UsersRepo {
  list(page: number, signal?: AbortSignal): Promise<UserPage>;
  create(request: CreateUserRequest): Promise<{ data: User; message: string }>;
  update(id: number, request: UpdateUserRequest): Promise<{ data: User; message: string }>;
  /** [fake-only] BF-20. */
  setPassword(id: number, password: string): Promise<{ data: User; message: string }>;
}
