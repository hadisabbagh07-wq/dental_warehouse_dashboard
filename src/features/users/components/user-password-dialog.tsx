import { useState } from 'react';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { PasswordField } from '@/core/ui/password-field';
import { useActionError } from '@/core/ui/use-action-error';
import { useToast } from '@/core/ui/use-toast';
import type { User } from '../api/schemas';
import { usersCopy } from '../copy';
import { useSetUserPassword } from '../hooks/use-users';

const copy = usersCopy.password;

interface UserPasswordDialogProps {
  user: User | null;
  onClose: () => void;
}

/**
 * "تغيير كلمة المرور" by the super admin: `PUT /users/{id}/password` (v14). The user is signed out on
 * every device; the server's message says so.
 */
export function UserPasswordDialog({ user, onClose }: UserPasswordDialogProps) {
  const setPassword = useSetUserPassword();
  const toast = useToast();
  const error = useActionError();
  const [password, setPasswordText] = useState('');
  const [short, setShort] = useState(false);
  const [shown, setShown] = useState(user);
  if (user !== null && user !== shown) {
    setShown(user);
    setPasswordText('');
    setShort(false);
    error.reset();
  }

  const close = () => {
    if (!setPassword.isPending) onClose();
  };

  const save = async () => {
    if (!shown) return;
    if (password.length < 8) {
      setShort(true);
      return;
    }
    error.reset();
    try {
      const { message } = await setPassword.mutateAsync({ id: shown.id, password });
      toast.success(message);
      onClose();
    } catch (failure) {
      error.take(failure, ['password']);
    }
  };

  return (
    <Dialog
      open={user !== null}
      onClose={close}
      title={copy.title(shown?.name ?? '')}
      description={copy.body}
      closeLabel={ar.common.close}
    >
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {error.message !== null && <Alert tone="danger">{error.message}</Alert>}
        <PasswordField
          label={copy.field}
          hint={usersCopy.form.passwordHint}
          showLabel={usersCopy.form.showPassword}
          hideLabel={usersCopy.form.hidePassword}
          dir="ltr"
          autoComplete="new-password"
          value={password}
          error={short ? usersCopy.form.passwordShort : error.field('password')}
          onChange={(event) => {
            setPasswordText(event.target.value);
            setShort(false);
          }}
        />
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={setPassword.isPending} onClick={close}>
            {copy.keep}
          </Button>
          <Button type="submit" loading={setPassword.isPending} disabled={error.refused}>
            {copy.confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
