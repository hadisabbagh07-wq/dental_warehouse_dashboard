import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transport } from '@/app/api';
import { repos } from '@/app/repos';
import { isSuperAdmin } from '@/core/permissions';
import type { LoginRequest, User } from '../api/schemas';
import { authKeys } from './keys';

/** Thrown when a valid login belongs to an admin or a worker: the token is already revoked. */
export class NotSuperAdminError extends Error {
  constructor() {
    super('not-super-admin');
    this.name = 'NotSuperAdminError';
  }
}

/** The signed-in user (`GET /auth/me`), only when a session may exist. */
export function useMe() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: ({ signal }) => repos.auth.me(signal),
    enabled: transport.hasSession(),
    staleTime: Infinity,
  });
}

/** Logs in; a non-super-admin login is logged out with its own token and never stored. */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: LoginRequest): Promise<User> => {
      const { token, user } = await repos.auth.login(request);
      if (!isSuperAdmin(user)) {
        await repos.auth.logout(token).catch(() => undefined);
        throw new NotSuperAdminError();
      }
      transport.startSession(token);
      queryClient.setQueryData(authKeys.me, user);
      return user;
    },
  });
}

/** Ends the session on the server (best effort) and always forgets it locally. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await repos.auth.logout();
      } finally {
        transport.clear();
        queryClient.clear();
      }
    },
  });
}

/** Forgets a session whose user may not use the dashboard (after `GET /auth/me`). */
export async function rejectSession(): Promise<void> {
  await repos.auth.logout().catch(() => undefined);
  transport.clear();
}
