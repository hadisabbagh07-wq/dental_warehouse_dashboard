import { formatSypAmount, formatUsd, type MoneyPair, roundHalfUp, signOf, SYP_SUFFIX } from '@/core/money';
import { cn } from './cn';

const tones = { '1': 'text-success-text', '0': 'text-muted', '-1': 'text-danger-text' } as const;

/**
 * A server amount that can be a gain or a loss (e.g. `profit.from_price_adjustments`): green with
 * "+" when positive, red with "-" when negative, grey at zero. The sign is read from the USD
 * amount as it is shown (2 decimals), so "+$0.00" never appears. Display only: no maths.
 */
export function SignedMoneyStack({
  value,
  usdOnly = false,
  className,
}: {
  value: MoneyPair;
  usdOnly?: boolean;
  className?: string;
}) {
  const sign = signOf(roundHalfUp(value.usd, 2));
  const plus = sign === 1 ? '+' : '';
  return (
    <span
      className={cn('flex flex-col items-start gap-1 whitespace-nowrap', tones[sign], className)}
      data-sign={sign}
    >
      <bdi dir="ltr" className="font-semibold tabular-nums">{`${plus}${formatUsd(value.usd)}`}</bdi>
      {!usdOnly && (
        // The signed number is isolated left-to-right so "+" / "-" stay before the digits.
        <bdi className="tabular-nums">
          <bdi dir="ltr">{`${plus}${formatSypAmount(value.syp)}`}</bdi> {SYP_SUFFIX}
        </bdi>
      )}
    </span>
  );
}
