import type { HTMLAttributes, ReactNode } from 'react';
import { ar } from '@/core/i18n/ar';
import { cn } from './cn';

/** Grey placeholder block; decorative. Wrap groups in <LoadingRegion> for screen readers. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div aria-hidden="true" className={cn('animate-pulse rounded-control bg-border', className)} {...props} />
  );
}

export function LoadingRegion({
  children,
  label = ar.states.loading,
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
