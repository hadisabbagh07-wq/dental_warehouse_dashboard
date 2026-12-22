import { Plus, UserRound } from 'lucide-react';
import { useState } from 'react';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { PageHeader } from '@/core/ui/page-header';
import { Pagination } from '@/core/ui/pagination';
import { Skeleton } from '@/core/ui/skeleton';
import { EmptyState, ErrorState } from '@/core/ui/states';
import { useMe } from '@/features/auth/hooks/use-session';
import type { User } from '../api/schemas';
import { UserActiveDialog } from '../components/user-active-dialog';
import { UserDialog, type UserTarget } from '../components/user-dialog';
import { UserPasswordDialog } from '../components/user-password-dialog';
import { UsersTable } from '../components/users-table';
import { usersCopy } from '../copy';
import { useUsers } from '../hooks/use-users';

const copy = usersCopy.list;

/** المستخدمون (Phase 7): list, add admin/worker, edit, activate/deactivate, password (BF-20). */
export function UsersPage() {
  const [page, setPage] = useState(1);
  const users = useUsers(page);
  const me = useMe();
  const [editing, setEditing] = useState<UserTarget | null>(null);
  const [toggling, setToggling] = useState<User | null>(null);
  const [password, setPassword] = useState<User | null>(null);

  let body;
  if (users.isPending) {
    body = (
      <div className="flex flex-col gap-3" aria-label={ar.states.loading} role="status">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  } else if (users.isError) {
    body = (
      <ErrorState
        message={isApiError(users.error) ? users.error.message : ar.api.invalidResponse}
        onRetry={() => void users.refetch()}
        retrying={users.isFetching}
      />
    );
  } else if (users.data.items.length === 0) {
    body = <EmptyState icon={UserRound} title={copy.emptyTitle} description={copy.emptyBody} />;
  } else {
    const { pagination } = users.data;
    body = (
      <div className="flex flex-col gap-4" aria-busy={users.isPlaceholderData || undefined}>
        <UsersTable
          users={users.data.items}
          meId={me.data?.id}
          onEdit={(user) => {
            setEditing({ user });
          }}
          onToggleActive={setToggling}
          onPassword={setPassword}
        />
        <Pagination
          label={copy.tableCaption}
          page={pagination.current_page}
          lastPage={pagination.last_page}
          total={pagination.total}
          onChange={setPage}
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          <Button
            onClick={() => {
              setEditing({ user: null });
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            {copy.add}
          </Button>
        }
      />
      <Card className="flex flex-col gap-6">{body}</Card>
      <UserDialog
        target={editing}
        onClose={() => {
          setEditing(null);
        }}
      />
      <UserActiveDialog
        user={toggling}
        onClose={() => {
          setToggling(null);
        }}
      />
      <UserPasswordDialog
        user={password}
        onClose={() => {
          setPassword(null);
        }}
      />
    </>
  );
}
