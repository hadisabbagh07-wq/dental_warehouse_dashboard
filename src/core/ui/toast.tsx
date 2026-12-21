import { CircleCheck, X } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from './button';
import { type ToastApi, ToastContext } from './use-toast';

interface Toast {
  id: number;
  message: string;
}

const HIDE_AFTER_MS = 6000;

/** Toasts appear at the bottom start corner and are announced politely. */
export function ToastProvider({ children, closeLabel }: { children: ReactNode; closeLabel: string }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => {
    setToasts((all) => all.filter((t) => t.id !== id));
  }, []);
  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => {
        setToasts((all) => [...all, { id: Date.now() + all.length, message }]);
      },
    }),
    [],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div role="status" aria-live="polite" className="fixed start-6 bottom-6 z-20 flex flex-col gap-2">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} closeLabel={closeLabel} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext>
  );
}

function ToastItem({
  toast,
  closeLabel,
  onDismiss,
}: {
  toast: Toast;
  closeLabel: string;
  onDismiss: (id: number) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, HIDE_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [toast.id, onDismiss]);

  return (
    <div className="flex max-w-sm items-start gap-3 rounded-tile border border-border bg-surface p-4 shadow-popover">
      <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
      <p className="flex-1 text-sm text-ink">{toast.message}</p>
      <Button
        variant="ghost"
        size="iconSm"
        aria-label={closeLabel}
        onClick={() => {
          onDismiss(toast.id);
        }}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
