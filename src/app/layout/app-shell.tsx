import { Outlet } from 'react-router';
import { ar } from '@/core/i18n/ar';
import { OfflineBanner } from '@/core/ui/states';
import { ToastProvider } from '@/core/ui/toast';
import { Sidebar } from './sidebar';

/** Layout of every signed-in page: floating sidebar on the right (RTL), page content beside it. */
export function AppShell() {
  return (
    <ToastProvider closeLabel={ar.common.close}>
      <div className="flex min-h-dvh">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-10 focus:rounded-control focus:bg-surface focus:p-3"
        >
          {ar.shell.skipToContent}
        </a>
        <Sidebar />
        <main
          id="content"
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col gap-6 py-8 ps-4 pe-8 print:p-6"
        >
          <OfflineBanner />
          <Outlet />
        </main>
      </div>
    </ToastProvider>
  );
}
