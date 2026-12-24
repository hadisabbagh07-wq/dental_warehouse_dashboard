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
  /** One file (the first chosen). */
  onFile?: (file: File | null) => void;
  /** With `multiple`: every chosen file, in the order picked. */
  onFiles?: (files: File[]) => void;
  /** With `multiple`: the text shown for more than one file, e.g. "3 صور". */
  countText?: (count: number) => string;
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
  onFiles,
  countText,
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
            const files = Array.from(event.target.files ?? []);
            const first = files[0] ?? null;
            setName(files.length > 1 && countText ? countText(files.length) : (first?.name ?? null));
            onFile?.(first);
            onFiles?.(files);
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
