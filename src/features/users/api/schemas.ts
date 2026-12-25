import { z } from 'zod';
import { intSchema } from '@/core/api';

/** Roles the super admin can give (v12): never `super_admin`. */
export const STAFF_ROLES = ['admin', 'worker'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** v12 `User`. */
export const userSchema = z.object({
  id: intSchema,
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  role: z.string(),
  role_label: z.string(),
  is_active: z.boolean(),
});

export const userPageSchema = z.object({
  items: z.array(userSchema),
  pagination: z.object({
    current_page: intSchema,
    last_page: intSchema,
    per_page: intSchema,
    total: intSchema,
  }),
});

/** `POST /users`. */
export const createUserRequestSchema = z.object({
  name: z.string().trim().min(1).max(255),
  email: z.string().trim().min(1),
  password: z.string().min(8),
  phone: z.string(),
  role: z.enum(STAFF_ROLES),
});

/** `PUT /users/{id}`: no password. A super admin keeps the role the server sent. */
export const updateUserRequestSchema = z.object({
  name: z.string().trim().min(1).max(255),
  email: z.string().trim().min(1),
  phone: z.string(),
  role: z.string().min(1),
  is_active: z.boolean(),
});

/** `POST /users/{id}/password` [fake-only] BF-20. */
export const activeRequestSchema = z.object({ is_active: z.boolean() });

export const passwordRequestSchema = z.object({ password: z.string().min(8) });

export type User = z.infer<typeof userSchema>;
export type UserPage = z.infer<typeof userPageSchema>;
export type CreateUserRequest = z.infer<typeof createUserRequestSchema>;
export type UpdateUserRequest = z.infer<typeof updateUserRequestSchema>;
