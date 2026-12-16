import { type Decimal } from './decimal';
import { roundHalfUp } from './round';

export const SYP_SUFFIX = 'ل.س';

function groupThousands(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "1903.0849" + 2 → "1,903.08". Rounds half away from zero for display only. */
export function formatDecimal(value: Decimal, places: number): string {
  const rounded = roundHalfUp(value, places);
  const negative = rounded.startsWith('-');
  const [int = '0', frac] = (negative ? rounded.slice(1) : rounded).split('.');
  const body = frac === undefined ? groupThousands(int) : `${groupThousands(int)}.${frac}`;
  return negative ? `-${body}` : body;
}

/** USD, 2 decimals: "$1,903.08", "-$12.50". */
export function formatUsd(value: Decimal): string {
  const text = formatDecimal(value, 2);
  return text.startsWith('-') ? `-$${text.slice(1)}` : `$${text}`;
}

/** SYP, no decimals: "24,740,000 ل.س". */
export function formatSyp(value: Decimal): string {
  return `${formatDecimal(value, 0)} ${SYP_SUFFIX}`;
}

/** SYP amount without the currency suffix (tables with a currency column header, chart axes). */
export function formatSypAmount(value: Decimal): string {
  return formatDecimal(value, 0);
}

/** Exchange rate (usd_to_syp): up to 2 decimals, trailing zeros removed: "13,000", "133.5". */
export function formatRate(value: Decimal): string {
  const text = formatDecimal(value, 2);
  return text.replace(/\.?0+$/, '');
}

/** Server-computed percentage (e.g. margin_percent "24.31") → "24%". Display only. */
export function formatPercent(value: Decimal): string {
  return `${formatDecimal(value, 0)}%`;
}
