/**
 * Money maths for the FAKE API only (CLAUDE.md: "Fakes may compute"). Amounts are bigint minor
 * units: USD cents (2 dp) and SYP piastres (2 dp). Real app code never imports this file.
 */

/** "1903.08" → 190308n (exactly 2 decimals expected). */
export function cents(text: string): bigint {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error(`fake money: bad amount ${text}`);
  const [, sign = '', int = '0', frac = ''] = match;
  const value = BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'));
  return sign === '-' ? -value : value;
}

/** 190308n → "1903.08" (as a JSON-ready decimal string). */
export function toAmount(minor: bigint): string {
  const negative = minor < 0n;
  const abs = negative ? -minor : minor;
  const int = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${int.toString()}.${frac}`;
}

/**
 * The fake server's rate: the new Syrian pound (~133 per USD, as on the real server since the
 * redenomination). Every fake SYP amount derives from it; the rate history ends with it.
 */
export const FAKE_RATE = 133n;

/**
 * USD cents × whole-pound rate → SYP minor units, rounded to the nearest 10 pounds, half-up
 * (v14: "syp is rounded to the nearest 10 (5 and above goes up)"). A product priced in SYP and a
 * payment in SYP keep their exact amounts: they never pass through here.
 */
export function usdToSyp(usdCents: bigint, rate: bigint): bigint {
  const exact = usdCents * rate;
  const ten = 1000n; // 10 pounds in minor units
  const rounded = (((exact < 0n ? -exact : exact) + ten / 2n) / ten) * ten;
  return exact < 0n ? -rounded : rounded;
}

/** profit / revenue × 100, 2 dp, half-up (fake server's margin_percent). */
export function marginPercent(profit: bigint, revenue: bigint): string | null {
  if (revenue === 0n) return null;
  const scaled = (profit * 1_000_000n) / revenue; // percent × 10^4
  const rounded = (scaled + (scaled >= 0n ? 50n : -50n)) / 100n; // percent × 100
  return toAmount(rounded);
}

export interface MoneyPairMinor {
  usd: bigint;
  syp: bigint;
}

export const zeroPair = (): MoneyPairMinor => ({ usd: 0n, syp: 0n });

export function addPair(a: MoneyPairMinor, b: MoneyPairMinor): MoneyPairMinor {
  return { usd: a.usd + b.usd, syp: a.syp + b.syp };
}

export function subPair(a: MoneyPairMinor, b: MoneyPairMinor): MoneyPairMinor {
  return { usd: a.usd - b.usd, syp: a.syp - b.syp };
}

/**
 * Serialises a pair as JSON number literals, like the real API (money arrives as numbers).
 * The handlers splice them into the JSON text with `rawJson`, so no float ever touches them.
 */
export function pairJson(pair: MoneyPairMinor): { usd: RawNumber; syp: RawNumber } {
  return { usd: raw(toAmount(pair.usd)), syp: raw(toAmount(pair.syp)) };
}

/** A number literal kept as text until the response body is written. */
export class RawNumber {
  constructor(readonly text: string) {}
  toJSON(): string {
    return `__RAW__${this.text}__RAW__`;
  }
}

export const raw = (text: string) => new RawNumber(text);

/** JSON.stringify, then unquote RawNumber markers into bare number literals. */
export function stringifyWithRawNumbers(value: unknown): string {
  return JSON.stringify(value).replace(/"__RAW__(-?\d+(?:\.\d+)?)__RAW__"/g, '$1');
}

/** A typed decimal with up to 4 places → minor units (2 dp), half-up. Fake server only. */
export function minorHalfUp(text: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,4}))?$/.exec(text);
  if (!match) throw new Error(`fake money: bad amount ${text}`);
  const [, int = '0', frac = ''] = match;
  const scaled = BigInt(int) * 10_000n + BigInt(frac.padEnd(4, '0')); // × 10^4
  return (scaled + 50n) / 100n;
}

/** SYP minor units → USD cents at a whole-pound rate, half-up (fake server's conversion). */
export function sypToUsdCents(sypMinor: bigint, rate: bigint): bigint {
  return (sypMinor + rate / 2n) / rate;
}
