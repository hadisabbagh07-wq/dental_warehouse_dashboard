import { type Decimal, formatSyp, formatUsd } from '@/core/money';
import { cn } from './cn';

interface MoneyProps {
  value: Decimal;
  currency: 'usd' | 'syp';
  className?: string;
}

/**
 * Displays one server amount. Formatting only (CLAUDE.md, Money).
 * USD is isolated left-to-right so "$" and "-" stay in place inside Arabic text.
 */
export function Money({ value, currency, className }: MoneyProps) {
  return currency === 'usd' ? (
    <bdi dir="ltr" className={cn('tabular-nums', className)}>
      {formatUsd(value)}
    </bdi>
  ) : (
    <bdi className={cn('tabular-nums', className)}>{formatSyp(value)}</bdi>
  );
}
