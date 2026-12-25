import type { Decimal } from '@/core/money';

/**
 * The ONE place a server amount becomes a JS number: chart bar heights (pixels) only.
 * The result is never shown, summed, rounded or sent anywhere; every label and tooltip
 * formats the original `Decimal` through core/money (CLAUDE.md Money, ADR-0002).
 * Recharts needs numbers to scale bars; a tiny float error moves a bar by far less than a pixel.
 */
export function plotValue(value: Decimal): number {
  // eslint-disable-next-line no-restricted-syntax -- bar geometry only (see above)
  return Number(value);
}

/** Charts animate for people, not for tests (stable screenshots) or reduced-motion users. */
export function chartAnimationsOn(): boolean {
  if (typeof window === 'undefined') return false;
  if (navigator.webdriver || typeof window.matchMedia !== 'function') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Y range of a rate step chart (pixels only, never shown): the data with 15 % of its spread above
 * and below, so a change from 127 to 133 is as visible as one from 12,400 to 13,000. A flat line
 * gets 1 % of its value (or 1) on each side. A fixed ±100 flattened charts of the new pound.
 */
export function rateAxisDomain([min, max]: readonly [number, number]): [number, number] {
  const spread = max - min;
  const pad = spread > 0 ? spread * 0.15 : Math.max(Math.abs(max) * 0.01, 1);
  return [min - pad, max + pad];
}
