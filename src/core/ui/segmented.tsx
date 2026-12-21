import { cn } from './cn';

interface SegmentedProps<T extends string> {
  /** Names the group for screen readers, e.g. "الفترة". */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Pill toggle (Option B): a group of buttons, the selected one raised and `aria-pressed`. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-1 rounded-full bg-surface-alt p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => {
              onChange(option.value);
            }}
            className={cn(
              'h-8 rounded-full px-4 text-sm font-semibold transition-colors',
              selected ? 'bg-surface text-ink shadow-popover' : 'text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
