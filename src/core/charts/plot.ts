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
