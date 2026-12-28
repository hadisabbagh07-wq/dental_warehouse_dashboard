import { cn } from '@/core/ui/cn';
import { NEEDS_REASONS, type NeedsCompletionCounts, type ProductFilters } from '../api/schemas';
import { productsCopy } from '../copy';

const copy = productsCopy.needs;

type Needs = ProductFilters['needs'];
type Counts = NeedsCompletionCounts;

interface NeedsCompletionChipsProps {
  value: Needs;
  /** The server's counts for the other filters (BF-44); absent while loading. */
  counts: Counts | undefined;
  onChange: (value: Needs) => void;
}

/**
 * "بحاجة لإكمال" (v15, BF-44; hidden until Railway serves v15): all products, any reason, or one of the six reasons, each with
 * the server's count. Pressing the chosen chip again shows every product.
 */
export function NeedsCompletionChips({ value, counts, onChange }: NeedsCompletionChipsProps) {
  const count = (n: number | undefined) => (n === undefined ? '…' : String(n));
  const options: { value: Needs; label: string }[] = [
    { value: '', label: copy.off },
    { value: 'any', label: copy.any(count(counts?.all)) },
    ...NEEDS_REASONS.map((reason) => ({
      value: reason,
      label: copy.reason(copy.reasons[reason], count(counts?.[reason])),
    })),
  ];
  return (
    <div role="group" aria-label={copy.label} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-muted">{copy.label}</span>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value === '' ? 'off' : option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => {
              onChange(selected ? '' : option.value);
            }}
            className={cn(
              'h-8 rounded-full border px-3 text-sm font-semibold tabular-nums transition-colors',
              selected
                ? 'border-primary-strong bg-sky-tint text-primary-text'
                : 'border-border bg-surface text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
