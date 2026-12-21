import { z } from 'zod';
import { authCopy } from '../copy';

/** Client checks before sending; the server re-validates and its 422 errors win. */
export const loginFormSchema = z.object({
  email: z.string().trim().min(1, authCopy.emailRequired).pipe(z.email(authCopy.emailInvalid)),
  password: z.string().min(1, authCopy.passwordRequired),
});
export type LoginFormInput = z.input<typeof loginFormSchema>;
export type LoginFormOutput = z.output<typeof loginFormSchema>;
