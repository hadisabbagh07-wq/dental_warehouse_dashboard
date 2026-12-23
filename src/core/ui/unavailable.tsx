import { Info } from 'lucide-react';
import { ar } from '@/core/i18n/ar';
import { cn } from './cn';

/** Short note where a feature the real API lacks would be: "غير متاح بعد من الخادم." */
export function Unavailable({ what, className }: { what?: string; className?: string }) {
  return (
    <p className={cn('flex items-center gap-2 text-sm text-muted', className)}>
      <Info aria-hidden="true" className="size-4 shrink-0" />
      {what === undefined ? ar.unavailable : `${what}: ${ar.unavailable}`}
    </p>
  );
}
