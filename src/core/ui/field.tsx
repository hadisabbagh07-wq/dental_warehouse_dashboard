import { type ComponentProps, type ReactNode, useId } from 'react';
import { cn } from './cn';

interface TextFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: ReactNode;
  hint?: ReactNode;
  /** Field error (e.g. from a 422 `errors` map); shown under the input and announced. */
  error?: string | undefined;
  /** A small control (Button size "iconSm") inside the input's end side, e.g. show password. */
  trailing?: ReactNode;
}

/** Labelled input: every input has a visible label (CLAUDE.md, accessibility). */
export function TextField({ label, hint, error, trailing, className, ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint !== undefined ? hintId : null, error !== undefined ? errorId : null]
    .filter(Boolean)
    .join(' ');

  const input = (
    <input
      id={id}
      className={cn(
        'h-10 w-full rounded-control border bg-surface px-3 text-md text-ink placeholder:text-muted',
        trailing !== undefined && 'pe-8',
        'disabled:cursor-not-allowed disabled:bg-surface-alt',
        error === undefined ? 'border-border' : 'border-danger',
      )}
      aria-invalid={error !== undefined || undefined}
      aria-describedby={describedBy === '' ? undefined : describedBy}
      {...props}
    />
  );

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {trailing === undefined ? (
        input
      ) : (
        <div className="relative">
          {input}
          <div className="absolute inset-y-0 end-1 flex items-center">{trailing}</div>
        </div>
      )}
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

interface TextAreaFieldProps extends Omit<ComponentProps<'textarea'>, 'id'> {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
}

/** Labelled multi-line text (e.g. a product description). */
export function TextAreaField({ label, hint, error, className, ...props }: TextAreaFieldProps) {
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
      <textarea
        id={id}
        rows={3}
        className={cn(
          'w-full rounded-control border bg-surface px-3 py-2 text-md text-ink placeholder:text-muted',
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
