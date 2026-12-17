import { z } from 'zod';
import { intSchema } from '@/core/api';

/** `User` (docs/api_contract.md, Auth). `role` stays a string so a new backend role never crashes login. */
export const userSchema = z.object({
  id: intSchema,
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  role: z.string(),
  role_label: z.string(),
  is_active: z.boolean(),
});
export type User = z.infer<typeof userSchema>;

export const loginResultSchema = z.object({
  token: z.string().min(1),
  token_type: z.string(),
  user: userSchema,
});
export type LoginResult = z.infer<typeof loginResultSchema>;

/** Request body of `POST /auth/login`. */
export const loginRequestSchema = z.object({ email: z.string(), password: z.string() });
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const nullDataSchema = z.null().or(z.undefined());
