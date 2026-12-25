import type { CreateUserRequest, UpdateUserRequest, User, UserPage } from '../api/schemas';

export interface UsersRepo {
  list(page: number, signal?: AbortSignal): Promise<UserPage>;
  create(request: CreateUserRequest): Promise<{ data: User; message: string }>;
  update(id: number, request: UpdateUserRequest): Promise<{ data: User; message: string }>;
  /** `PATCH /users/{id} { is_active }` (v14): signs the user out everywhere. */
  setActive(id: number, isActive: boolean): Promise<{ data: User; message: string }>;
  /** `PUT /users/{id}/password` (v14): signs the user out everywhere. */
  setPassword(id: number, password: string): Promise<{ data: User; message: string }>;
}
