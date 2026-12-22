import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { useActionError } from '@/core/ui/use-action-error';
import { useToast } from '@/core/ui/use-toast';
import type { User } from '../api/schemas';
import { usersCopy } from '../copy';
import { useUpdateUser } from '../hooks/use-users';

const copy = usersCopy.active;

interface UserActiveDialogProps {
  user: User | null;
  onClose: () => void;
}

/**
 * "إيقاف الحساب" / "تفعيل الحساب": `PUT /users/{id}` with the user's own fields as the server sent
 * them and `is_active` flipped. Never retried; a refusal is shown and the button stays off.
 */
export function UserActiveDialog({ user, onClose }: UserActiveDialogProps) {
  const update = useUpdateUser();
  const toast = useToast();
  const error = useActionError();
  const [shown, setShown] = useState(user);
  if (user !== null && user !== shown) {
    setShown(user);
    error.reset();
  }
  const deactivating = shown?.is_active ?? true;
  const name = shown?.name ?? '';

  const close = () => {
    if (!update.isPending) onClose();
  };

  const confirm = async () => {
    if (!shown) return;
    error.reset();
    try {
      const { message } = await update.mutateAsync({
        id: shown.id,
        request: {
          name: shown.name,
          email: shown.email,
          phone: shown.phone ?? '',
          role: shown.role,
          is_active: !shown.is_active,
        },
      });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure);
    }
  };

  return (
    <Dialog
      open={user !== null}
      onClose={close}
      title={deactivating ? copy.deactivateTitle(name) : copy.activateTitle(name)}
      description={deactivating ? copy.deactivateBody : copy.activateBody}
      closeLabel={ar.common.close}
    >
      <div className="flex flex-col gap-4">
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={update.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button
            variant={deactivating ? 'danger' : 'primary'}
            loading={update.isPending}
            disabled={error.refused}
            onClick={() => void confirm()}
          >
            {deactivating ? copy.deactivate(name) : copy.activate(name)}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
