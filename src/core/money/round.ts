import { type Decimal, toDecimal } from './decimal';

/** Adds one to a string of digits ("199" → "200", "9" → "10"). */
function incrementDigits(digits: string): string {
  const out = digits.split('');
  for (let i = out.length - 1; i >= 0; i -= 1) {
    if (out[i] === '9') {
      out[i] = '0';
    } else {
      out[i] = String.fromCharCode((out[i] ?? '0').charCodeAt(0) + 1);
      return out.join('');
    }
  }
  return `1${out.join('')}`;
}

/**
 * Rounds a decimal to `places` fractional digits, half away from zero ("half-up" on the magnitude),
 * using string operations only. FOR DISPLAY ONLY (decision Q3): the result must never be summed or
 * sent back to the server.
 *
 *   roundHalfUp("57.8556", 2) → "57.86"   roundHalfUp("10753.5", 0) → "10754"
 *   roundHalfUp("-0.005", 2) → "-0.01"    roundHalfUp("-0.004", 2) → "0.00"
 */
export function roundHalfUp(value: Decimal, places: number): Decimal {
  if (!Number.isInteger(places) || places < 0) throw new RangeError('places must be a whole number ≥ 0');

  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [int = '0', frac = ''] = unsigned.split('.');

  let keptInt = int;
  let keptFrac: string;
  if (frac.length <= places) {
    keptFrac = frac.padEnd(places, '0');
  } else {
    keptFrac = frac.slice(0, places);
    const next = frac.charAt(places);
    if (next >= '5') {
      const bumped = incrementDigits(keptInt + keptFrac);
      keptInt = bumped.slice(0, bumped.length - places);
      keptFrac = bumped.slice(bumped.length - places);
    }
  }

  const isZero = /^0*$/.test(keptInt + keptFrac);
  const body = places === 0 ? keptInt : `${keptInt}.${keptFrac}`;
  // toDecimal keeps trailing zeros, so "57.80" stays "57.80".
  return toDecimal(negative && !isZero ? `-${body}` : body);
}
