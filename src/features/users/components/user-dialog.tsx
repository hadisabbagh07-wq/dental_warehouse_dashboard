import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Dialog } from '@/core/ui/dialog';
import { TextField } from '@/core/ui/field';
import { PasswordField } from '@/core/ui/password-field';
import { SelectField } from '@/core/ui/select-field';
import { useToast } from '@/core/ui/use-toast';
import { normaliseTypedNumber } from '@/core/utils/typed-number';
import { STAFF_ROLES, type User } from '../api/schemas';
import { usersCopy } from '../copy';
import { useCreateUser, useUpdateUser } from '../hooks/use-users';

const copy = usersCopy.form;
const FIELDS = ['name', 'email', 'phone', 'role', 'password'] as const;
type Field = (typeof FIELDS)[number];
const isField = (key: string): key is Field => (FIELDS as readonly string[]).includes(key);

const formSchema = z.object({
  name: z.string().trim().min(1, copy.nameRequired).max(255),
  email: z.string().trim().pipe(z.email(copy.emailInvalid)),
  phone: z
    .string()
    .transform(normaliseTypedNumber)
    .pipe(z.string().regex(/^\+?\d{0,30}$/, copy.phoneInvalid)),
  role: z.string(),
  /** Only on a new user; an edit never sends a password. */
  password: z.string(),
});
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

/** `null` user = a new one. */
export interface UserTarget {
  user: User | null;
}

interface UserFormProps {
  user: User | null;
  onDone: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

function UserForm({ user, onDone, onCancel, onPendingChange }: UserFormProps) {
  const create = useCreateUser();
  const update = useUpdateUser();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const isNew = user === null;
  const fixedRole = user?.role === 'super_admin';
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(
      isNew
        ? formSchema.refine((values) => values.password.length >= 8, {
            path: ['password'],
            error: copy.passwordShort,
          })
        : formSchema,
    ),
    mode: 'onTouched',
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      role: user?.role ?? 'worker',
      password: '',
    },
  });
  const errors = form.formState.errors;
  const pending = create.isPending || update.isPending;

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    onPendingChange(true);
    try {
      const base = { name: values.name, email: values.email, phone: values.phone };
      const role = STAFF_ROLES.find((option) => option === values.role) ?? 'worker';
      const { message } = user
        ? await update.mutateAsync({
            id: user.id,
            request: { ...base, role: fixedRole ? user.role : role, is_active: user.is_active },
          })
        : await create.mutateAsync({ ...base, role, password: values.password });
      toast.success(message);
      onDone();
    } catch (error) {
      if (!isApiError(error)) {
        setFormError(ar.api.invalidResponse);
        return;
      }
      if (error.is(422)) {
        const unknown: string[] = [];
        let first = true;
        for (const [key, messages] of Object.entries(error.fieldErrors)) {
          const message = messages[0];
          if (message === undefined) continue;
          if (isField(key) && !(key === 'role' && fixedRole) && !(key === 'password' && !isNew)) {
            form.setError(key, { type: 'server', message }, { shouldFocus: first });
            first = false;
          } else unknown.push(message);
        }
        setFormError(unknown.length > 0 ? unknown.join(' ') : first ? error.message : null);
        return;
      }
      setFormError(error.message);
    } finally {
      onPendingChange(false);
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void submit(event)}>
      {formError !== null && <Alert tone="danger">{formError}</Alert>}
      <TextField
        label={copy.name}
        autoComplete="off"
        error={errors.name?.message}
        {...form.register('name')}
      />
      <TextField
        label={copy.email}
        hint={copy.emailHint}
        type="email"
        dir="ltr"
        className="[&_input]:text-end"
        autoComplete="off"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <TextField
        label={copy.phone}
        type="tel"
        dir="ltr"
        inputMode="tel"
        className="[&_input]:text-end"
        autoComplete="off"
        error={errors.phone?.message}
        {...form.register('phone')}
      />
      {fixedRole ? (
        <p className="text-sm text-muted">{copy.roleFixed}</p>
      ) : (
        <SelectField
          label={copy.role}
          hint={copy.roleHint}
          error={errors.role?.message}
          options={STAFF_ROLES.map((role) => ({ value: role, label: usersCopy.roles[role] ?? role }))}
          {...form.register('role')}
        />
      )}
      {isNew && (
        <PasswordField
          label={copy.password}
          hint={copy.passwordHint}
          showLabel={copy.showPassword}
          hideLabel={copy.hidePassword}
          dir="ltr"
          autoComplete="new-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
      )}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          {ar.common.cancel}
        </Button>
        <Button type="submit" loading={pending}>
          {isNew ? copy.create : copy.save}
        </Button>
      </div>
    </form>
  );
}

interface UserDialogProps {
  target: UserTarget | null;
  onClose: () => void;
}

/** "مستخدم جديد" (admin or worker, with a first password) / "تعديل …" (no password, no own role). */
export function UserDialog({ target, onClose }: UserDialogProps) {
  const [pending, setPending] = useState(false);
  // The title stays while the dialog closes.
  const [shown, setShown] = useState(target);
  if (target !== null && target !== shown) setShown(target);
  const user = shown?.user ?? null;

  return (
    <Dialog
      open={target !== null}
      onClose={() => {
        if (!pending) onClose();
      }}
      title={user ? copy.editTitle(user.name) : copy.newTitle}
      closeLabel={ar.common.close}
    >
      {target && (
        <UserForm
          key={target.user?.id ?? 'new'}
          user={target.user}
          onCancel={onClose}
          onDone={onClose}
          onPendingChange={setPending}
        />
      )}
    </Dialog>
  );
}
