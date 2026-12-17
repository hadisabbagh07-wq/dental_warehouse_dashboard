import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from './cn';

const pillVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap tabular-nums',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-alt text-ink',
        primary: 'bg-sky-tint text-primary-strong',
        success: 'bg-success-tint text-success-text',
        warning: 'bg-warning-tint text-warning-text',
        danger: 'bg-danger-tint text-danger-text',
        violet: 'bg-violet-tint text-violet',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export interface PillProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof pillVariants> {}

export function Pill({ className, tone, ...props }: PillProps) {
  return <span className={cn(pillVariants({ tone }), className)} {...props} />;
}
