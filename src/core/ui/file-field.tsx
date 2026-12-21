import { ImageUp } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId, useState } from 'react';
import { buttonVariants } from './button-variants';
import { cn } from './cn';

interface FileFieldProps extends Omit<ComponentProps<'input'>, 'id' | 'type' | 'onChange'> {
  label: ReactNode;
  /** Text of the visible "choose" button, e.g. "اختيار صورة". */
  chooseLabel: string;
  /** Shown while nothing is chosen. */
  emptyText: string;
  hint?: ReactNode;
  error?: string | undefined;
  onFile: (file: File | null) => void;
}

/**
 * File picker with Arabic text: the native input stays in the page (keyboard, screen readers)
 * but is visually hidden; its focus ring is drawn on the visible button.
 */
export function FileField({
  label,
  chooseLabel,
  emptyText,
  hint,
  error,
  onFile,
  className,
  ...props
}: FileFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [name, setName] = useState<string | null>(null);
  const describedBy = [hint !== undefined ? hintId : null, error !== undefined ? errorId : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="file"
          className="peer sr-only"
          aria-invalid={error !== undefined || undefined}
          aria-describedby={describedBy === '' ? undefined : describedBy}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            setName(file?.name ?? null);
            onFile(file);
          }}
          {...props}
        />
        <label
          htmlFor={id}
          className={cn(
            buttonVariants({ variant: 'secondary', size: 'sm' }),
            'cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
          )}
        >
          <ImageUp className="size-4" aria-hidden="true" />
          {chooseLabel}
        </label>
        <span className="text-sm text-muted" aria-live="polite">
          {name ?? emptyText}
        </span>
      </div>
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
