import { CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn';

type Tone = 'danger' | 'warning' | 'info';

const tones: Record<Tone, { box: string; icon: LucideIcon }> = {
  danger: { box: 'bg-danger-tint text-danger-text', icon: CircleAlert },
  warning: { box: 'bg-warning-tint text-warning-text', icon: TriangleAlert },
  info: { box: 'bg-sky-tint text-primary-strong', icon: Info },
};

interface AlertProps {
  tone: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Form-level or page-level message. Announced to screen readers when it appears. */
export function Alert({ tone, title, children, className }: AlertProps) {
  const { box, icon: Icon } = tones[tone];
  return (
    <div role="alert" className={cn('flex items-start gap-3 rounded-tile px-4 py-3 text-sm', box, className)}>
      <Icon className="mt-1 size-4 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        {title !== undefined && <p className="font-bold">{title}</p>}
        {children !== undefined && <div className="font-medium">{children}</div>}
      </div>
    </div>
  );
}
