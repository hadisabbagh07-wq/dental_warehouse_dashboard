import { cva } from 'class-variance-authority';

/** Button classes; also used by links that look like buttons (react-router `<Link>`). */
export const buttonVariants = cva(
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
