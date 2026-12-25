import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { repos } from '@/app/repos';
import type { CreateUserRequest, UpdateUserRequest } from '../api/schemas';
import { userKeys } from './keys';

export function useUsers(page: number) {
  return useQuery({
    queryKey: userKeys.list(page),
    queryFn: ({ signal }) => repos.users.list(page, signal),
    placeholderData: keepPreviousData,
  });
}

/** User changes touch the users list and the invoices seller filter. Never retried. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => ['users', 'invoices'].includes(String(query.queryKey[0])),
    });
}

export function useCreateUser() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (request: CreateUserRequest) => repos.users.create(request),
    onSuccess: () => void refresh(),
  });
}

export function useUpdateUser() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: UpdateUserRequest }) =>
      repos.users.update(id, request),
    onSuccess: () => void refresh(),
  });
}

export function useSetUserActive() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) => repos.users.setActive(id, isActive),
    onSuccess: () => void refresh(),
  });
}

export function useSetUserPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) => repos.users.setPassword(id, password),
  });
}
