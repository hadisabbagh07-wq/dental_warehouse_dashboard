import { KeyRound, Pencil, Power, PowerOff } from 'lucide-react';
import { capabilities } from '@/app/capabilities';
import { Button } from '@/core/ui/button';
import { Pill } from '@/core/ui/pill';
import { Tooltip } from '@/core/ui/tooltip';
import type { User } from '../api/schemas';
import { usersCopy } from '../copy';

const copy = usersCopy.list;

interface UsersTableProps {
  users: readonly User[];
  /** The signed-in super admin: never offered "إيقاف الحساب" on their own row. */
  meId: number | undefined;
  onEdit: (user: User) => void;
  onToggleActive: (user: User) => void;
  onPassword: (user: User) => void;
}

const actionClass = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

export function UsersTable({ users, meId, onEdit, onToggleActive, onPassword }: UsersTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.tableCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.name}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.email}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.role}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.status}
            </th>
            <th scope="col" className="py-2 text-end font-medium">
              <span className="sr-only">{copy.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const isMe = user.id === meId;
            return (
              <tr key={user.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="py-3 pe-4 text-start font-semibold text-ink">
                  <span className="flex flex-wrap items-center gap-2">
                    {user.name}
                    {isMe && <Pill tone="primary">{copy.you}</Pill>}
                  </span>
                </th>
                <td className="py-3 pe-4 text-ink">
                  <span className="flex flex-col items-start gap-1">
                    <bdi dir="ltr">{user.email}</bdi>
                    {user.phone !== null && user.phone !== '' && (
                      <bdi dir="ltr" className="text-muted tabular-nums">
                        {user.phone}
                      </bdi>
                    )}
                  </span>
                </td>
                <td className="py-3 pe-4">
                  <Pill tone={user.role === 'super_admin' ? 'violet' : 'neutral'}>
                    {usersCopy.roleName(user.role, user.role_label)}
                  </Pill>
                </td>
                <td className="py-3 pe-4">
                  <Pill tone={user.is_active ? 'success' : 'danger'}>
                    {user.is_active ? copy.active : copy.inactive}
                  </Pill>
                </td>
                <td className="py-3">
                  <span className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="iconSm"
                      aria-label={copy.edit(user.name)}
                      onClick={() => {
                        onEdit(user);
                      }}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </Button>
                    {capabilities.resetUserPassword && (
                      <Button
                        variant="ghost"
                        size="iconSm"
                        aria-label={copy.password(user.name)}
                        onClick={() => {
                          onPassword(user);
                        }}
                      >
                        <KeyRound className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                    {isMe ? (
                      <Tooltip text={copy.selfBlocked}>
                        {(describedBy) => (
                          <Button
                            variant="ghost"
                            size="iconSm"
                            className={`text-muted hover:bg-transparent ${actionClass}`}
                            aria-label={copy.deactivate(user.name)}
                            aria-disabled="true"
                            aria-describedby={describedBy}
                          >
                            <PowerOff className="size-4" aria-hidden="true" />
                          </Button>
                        )}
                      </Tooltip>
                    ) : (
                      <Button
                        variant="ghost"
                        size="iconSm"
                        className={
                          user.is_active
                            ? 'text-danger-text hover:bg-danger-tint'
                            : 'text-success-text hover:bg-success-tint'
                        }
                        aria-label={user.is_active ? copy.deactivate(user.name) : copy.activate(user.name)}
                        onClick={() => {
                          onToggleActive(user);
                        }}
                      >
                        {user.is_active ? (
                          <PowerOff className="size-4" aria-hidden="true" />
                        ) : (
                          <Power className="size-4" aria-hidden="true" />
                        )}
                      </Button>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
