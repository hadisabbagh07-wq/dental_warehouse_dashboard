import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Decimal } from '@/core/money';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';
import { Skeleton } from '@/core/ui/skeleton';

const tones = {
  primary: 'bg-sky-tint text-primary-strong',
  violet: 'bg-violet-tint text-violet',
  warning: 'bg-warning-tint text-warning-text',
  success: 'bg-success-tint text-success-text',
} as const;

interface KpiCardProps {
  title: string;
  icon: LucideIcon;
  tone: keyof typeof tones;
  /** USD amount from the server; undefined while loading. */
  value: Decimal | undefined;
  /** Second line (SYP amount, invoice count, margin). */
  detail?: ReactNode;
}

/** One KPI tile of the overview's first row (Option B). */
export function KpiCard({ title, icon: Icon, tone, value, detail }: KpiCardProps) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <header className="flex items-center gap-2">
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', tones[tone])}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h2 className="text-sm font-semibold whitespace-nowrap text-muted">{title}</h2>
      </header>
      {value === undefined ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
      ) : (
        <>
          <p className="text-2xl font-bold text-ink">
            <Money value={value} currency="usd" />
          </p>
          {detail !== undefined && <p className="text-sm text-muted tabular-nums">{detail}</p>}
        </>
      )}
    </section>
  );
}
