import { ar } from '@/core/i18n/ar';
import { connectionProblem } from '@/app/connection';
import { LoaderCircle } from 'lucide-react';
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { transport } from '@/app/api';
import { isApiError } from '@/core/api';
import { isSuperAdmin } from '@/core/permissions';
import { ErrorState, OfflineBanner } from '@/core/ui/states';
import { authCopy } from '../copy';
import { rejectSession, useMe } from '../hooks/use-session';

/**
 * Guards every page but /login: restores the session with `GET /auth/me` and lets only
 * `super_admin` through. Other roles are logged out and sent to /login with the notice.
 */
export function AuthGate() {
  const location = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  const rejected = me.data !== undefined && !isSuperAdmin(me.data);

  useEffect(() => {
    if (!rejected) return;
    void rejectSession().then(() =>
      navigate('/login', { replace: true, state: { notice: 'not-super-admin' } }),
    );
  }, [rejected, navigate]);

  if (!transport.hasSession() && me.data === undefined) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (me.isError) {
    // 401 is handled by the API client (session cleared, redirected to /login).
    if (isApiError(me.error) && me.error.is(401)) return null;
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 p-6">
        <OfflineBanner />
        <ErrorState
          message={connectionProblem(me.error)?.body ?? me.error.message}
          {...(connectionProblem(me.error) ? { title: ar.api.networkTitle } : {})}
          retrying={me.isFetching}
          onRetry={() => {
            void me.refetch();
          }}
        />
      </main>
    );
  }
  if (me.data === undefined || rejected) return <SessionLoading />;
  return <Outlet />;
}

function SessionLoading() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 text-muted" aria-busy="true">
      <LoaderCircle className="size-6 animate-spin text-primary-strong" aria-hidden="true" />
      <p role="status" className="text-md">
        {authCopy.restoring}
      </p>
    </main>
  );
}
