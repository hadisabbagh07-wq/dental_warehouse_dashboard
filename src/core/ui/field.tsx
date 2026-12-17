import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from './cn';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: ReactNode;
  hint?: ReactNode;
  /** Field error (e.g. from a 422 `errors` map); shown under the input and announced. */
  error?: string | undefined;
}

/** Labelled input: every input has a visible label (CLAUDE.md, accessibility). */
export function TextField({ label, hint, error, className, ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint !== undefined ? hintId : null, error !== undefined ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          'h-10 rounded-control border bg-surface px-3 text-md text-ink placeholder:text-muted',
          'disabled:cursor-not-allowed disabled:bg-surface-alt',
          error === undefined ? 'border-border' : 'border-danger',
        )}
        aria-invalid={error !== undefined || undefined}
        aria-describedby={describedBy === '' ? undefined : describedBy}
        {...props}
      />
      {hint !== undefined && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="text-sm font-medium text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
