import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-primary-strong text-on-primary hover:bg-primary-hover',
        secondary: 'border border-border bg-surface text-ink hover:bg-surface-alt',
        soft: 'bg-sky-tint text-primary-strong hover:bg-primary-soft',
        ghost: 'text-primary-strong hover:bg-sky-tint',
        danger: 'bg-danger-text text-on-primary hover:bg-danger',
        onRate: 'bg-surface text-primary-strong hover:bg-sky-tint',
        onDark: 'text-sidebar-ink hover:bg-sidebar',
      },
      size: {
        md: 'h-10 px-5 text-sm',
        sm: 'h-8 px-4 text-sm',
        icon: 'size-10',
        iconSm: 'size-8',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Shows a spinner, disables the button and sets aria-busy: prevents double submits. */
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  type = 'button',
  'aria-busy': ariaBusy,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled === true || loading}
      {...props}
      // `loading` always wins, so a caller can't hide the busy state.
      aria-busy={loading ? true : ariaBusy}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
