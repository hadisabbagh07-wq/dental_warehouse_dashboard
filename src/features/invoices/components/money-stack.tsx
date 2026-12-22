import type { MoneyPair } from '@/core/money';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';

/** A server amount: USD on top, SYP under it. Display only. */
export function MoneyStack({
  value,
  strong = false,
  className,
}: {
  value: MoneyPair;
  strong?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('flex flex-col items-start gap-1 whitespace-nowrap', className)}>
      <Money className={strong ? 'font-semibold text-ink' : 'text-ink'} value={value.usd} currency="usd" />
      <Money className="text-muted" value={value.syp} currency="syp" />
    </span>
  );
}
