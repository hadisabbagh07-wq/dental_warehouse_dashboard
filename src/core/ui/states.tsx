import { CloudOff, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ar } from '@/core/i18n/ar';
import { useOnlineStatus } from '@/core/utils/use-online-status';
import { Button } from './button';
import { cn } from './cn';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  /** Says what to do next. */
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-8 text-center', className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-sky-tint text-primary-strong">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="text-md font-bold text-ink">{title}</p>
      <p className="max-w-sm text-sm text-muted">{description}</p>
      {action}
    </div>
  );
}

interface ErrorStateProps {
  /** The server's Arabic message when there is one. */
  message: string;
  /** Defaults to "حدث خطأ"-style generic title. */
  title?: string;
  onRetry: () => void;
  retrying?: boolean;
  className?: string;
}

export function ErrorState({ message, title, onRetry, retrying = false, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 px-6 py-8 text-center', className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-danger-tint text-danger-text">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </span>
      <p className="text-md font-bold text-ink">{title ?? ar.states.errorTitle}</p>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying}>
        {ar.states.retry}
      </Button>
    </div>
  );
}

/** Shown at the top of every page while the browser is offline. */
export function OfflineBanner({ forceVisible = false }: { forceVisible?: boolean }) {
  const online = useOnlineStatus();
  if (online && !forceVisible) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-tile bg-warning-tint px-4 py-3 text-sm font-medium text-warning-text"
    >
      <CloudOff className="size-4 shrink-0" aria-hidden="true" />
      {ar.states.offline}
    </div>
  );
}
