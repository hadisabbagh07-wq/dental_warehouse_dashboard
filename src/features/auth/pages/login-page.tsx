import { connectionProblem } from '@/app/connection';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { transport } from '@/app/api';
import markBlue from '@/assets/brand/sahli-mark-blue.svg';
import markWhite from '@/assets/brand/sahli-mark-white.svg';
import { isApiError } from '@/core/api';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { TextField } from '@/core/ui/field';
import { OfflineBanner } from '@/core/ui/states';
import { type LoginFormInput, type LoginFormOutput, loginFormSchema } from '../components/login-form-schema';
import { fromFromState, noticeFromState } from '../components/login-notice';
import { authCopy } from '../copy';
import { NotSuperAdminError, useLogin } from '../hooks/use-session';

interface FormAlert {
  tone: 'danger' | 'warning' | 'info';
  title?: string;
  body: string;
}

const NOT_SUPER_ADMIN: FormAlert = {
  tone: 'danger',
  title: authCopy.notSuperAdminTitle,
  body: authCopy.notSuperAdminBody,
};

function initialAlert(state: unknown): FormAlert | null {
  const notice = noticeFromState(state);
  if (notice === 'not-super-admin') return NOT_SUPER_ADMIN;
  if (notice === 'session-expired') return { tone: 'info', body: authCopy.sessionExpired };
  if (notice === 'account-disabled') return { tone: 'danger', body: authCopy.accountDisabled };
  return null;
}

const FIELDS = ['email', 'password'] as const;
type Field = (typeof FIELDS)[number];
const isField = (key: string): key is Field => (FIELDS as readonly string[]).includes(key);

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const login = useLogin();
  const [hadSession] = useState(() => transport.hasSession());
  const [alert, setAlert] = useState<FormAlert | null>(() => initialAlert(location.state));
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<LoginFormInput, unknown, LoginFormOutput>({
    resolver: zodResolver(loginFormSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  if (hadSession) return <Navigate to="/" replace />;

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    try {
      await login.mutateAsync(values);
      await navigate(fromFromState(location.state), { replace: true });
    } catch (error) {
      setAlert(
        alertFor(error, (field, message) => {
          form.setError(field, { type: 'server', message }, { shouldFocus: true });
        }),
      );
      if (error instanceof NotSuperAdminError) form.resetField('password');
    }
  });

  const pending = isSubmitting || login.isPending;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
      <div className="w-full max-w-4xl">
        <OfflineBanner />
      </div>
      <div className="grid w-full max-w-4xl grid-cols-2 overflow-hidden rounded-sidebar border border-border bg-surface">
        <section className="flex flex-col justify-between gap-8 bg-sidebar p-8 text-sidebar-ink">
          <div className="flex items-center gap-3">
            {/* Decorative: the brand name is written right beside it. */}
            <img src={markWhite} alt="" className="h-10 w-auto shrink-0" />
            <div>
              <p className="text-md font-bold">{authCopy.brandTitle}</p>
              <p className="text-sm text-sidebar-muted">{authCopy.brandSubtitle}</p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-2xl font-bold">{authCopy.panelTitle}</p>
            <p className="text-md text-sidebar-muted">{authCopy.panelBody}</p>
          </div>
          <p className="text-sm text-sidebar-muted">{authCopy.panelFootnote}</p>
        </section>

        <section className="flex flex-col gap-6 p-8">
          <header className="flex flex-col gap-2">
            {/* The logo blue (#1D4ED8) is too dark on the dark theme's surface: the white mark there. */}
            <img src={markBlue} alt={authCopy.logoAlt} className="mb-4 h-12 w-auto self-start dark:hidden" />
            <img
              src={markWhite}
              alt={authCopy.logoAlt}
              className="mb-4 hidden h-12 w-auto self-start dark:block"
            />
            <h1 className="text-2xl font-bold text-ink">{authCopy.title}</h1>
            <p className="text-md text-muted">{authCopy.subtitle}</p>
          </header>

          {alert !== null && (
            <Alert tone={alert.tone} {...(alert.title === undefined ? {} : { title: alert.title })}>
              {alert.body}
            </Alert>
          )}

          <form className="flex flex-col gap-4" noValidate onSubmit={(event) => void onSubmit(event)}>
            <TextField
              label={authCopy.email}
              type="email"
              dir="ltr"
              className="[&_input]:text-end"
              autoComplete="username"
              placeholder="name@example.com"
              error={errors.email?.message}
              {...form.register('email')}
            />
            <TextField
              label={authCopy.password}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              error={errors.password?.message}
              trailing={
                <Button
                  variant="ghost"
                  size="iconSm"
                  aria-label={showPassword ? authCopy.hidePassword : authCopy.showPassword}
                  aria-pressed={showPassword}
                  onClick={() => {
                    setShowPassword((shown) => !shown);
                  }}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </Button>
              }
              {...form.register('password')}
            />
            <Button type="submit" className="mt-2 w-full" loading={pending}>
              {authCopy.submit}
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}

/** Server and network failures → what the form shows. Field errors go next to their field. */
function alertFor(error: unknown, setFieldError: (field: Field, message: string) => void): FormAlert | null {
  if (error instanceof NotSuperAdminError) return NOT_SUPER_ADMIN;
  if (!isApiError(error)) return { tone: 'danger', body: String(error) };
  const unreachable = connectionProblem(error);
  if (unreachable) return { tone: 'danger', ...unreachable };
  if (error.is(429)) return { tone: 'warning', title: authCopy.tooManyTitle, body: error.message };
  if (error.is(403, 'account_disabled')) {
    return { tone: 'danger', title: authCopy.accountDisabledTitle, body: error.message };
  }
  if (error.is(401, 'invalid_credentials')) {
    return { tone: 'danger', title: authCopy.wrongCredentialsTitle, body: error.message };
  }
  if (error.is(422)) {
    const other: string[] = [];
    for (const [key, messages] of Object.entries(error.fieldErrors)) {
      const message = messages[0];
      if (message === undefined) continue;
      if (isField(key)) setFieldError(key, message);
      else other.push(message);
    }
    const fieldsShown = Object.keys(error.fieldErrors).some(isField);
    if (other[0] !== undefined) return { tone: 'danger', body: other[0] };
    return fieldsShown ? null : { tone: 'danger', body: error.message };
  }
  return { tone: 'danger', body: error.message };
}
