import { type ComponentProps, type ReactNode, useId } from 'react';
import { cn } from './cn';

interface CheckboxFieldProps extends Omit<ComponentProps<'input'>, 'id' | 'type'> {
  label: ReactNode;
  hint?: ReactNode;
}

/** A checkbox with its label beside it (the whole label is the click target). */
export function CheckboxField({ label, hint, className, ...props }: CheckboxFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label
        htmlFor={id}
        className="flex h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-ink"
      >
        <input
          id={id}
          type="checkbox"
          className="size-4 accent-primary-strong"
          aria-describedby={hint === undefined ? undefined : hintId}
          {...props}
        />
        {label}
      </label>
      {hint !== undefined && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
