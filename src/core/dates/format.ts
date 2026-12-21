/**
 * Dates are shown in Asia/Damascus with Levantine Arabic month names (كانون الأول) and Latin digits.
 * Framework-free; ≥ 90 % coverage.
 */

export const DAMASCUS_TZ = 'Asia/Damascus';
const LOCALE = 'ar-SY';

const base: Intl.DateTimeFormatOptions = { timeZone: DAMASCUS_TZ, numberingSystem: 'latn' };

const longDate = new Intl.DateTimeFormat(LOCALE, { ...base, day: 'numeric', month: 'long', year: 'numeric' });
const withWeekday = new Intl.DateTimeFormat(LOCALE, {
  ...base,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const monthDay = new Intl.DateTimeFormat(LOCALE, { ...base, day: 'numeric', month: 'long' });
const monthName = new Intl.DateTimeFormat(LOCALE, { ...base, month: 'long' });
const dateTime = new Intl.DateTimeFormat(LOCALE, {
  ...base,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const isoParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: DAMASCUS_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const NAIVE_DATETIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(:\d{2})?)$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class InvalidTimestampError extends Error {
  constructor(input: string) {
    super(`Unsupported timestamp: "${input}"`);
    this.name = 'InvalidTimestampError';
  }
}

/**
 * Parses timestamps sent by the API.
 * - ISO 8601 with offset: `2026-12-11T19:59:30+00:00`
 * - Zone-less `2026-11-16 11:15:00` (only `oldest_invoice_at`, BF-13): read as UTC, Laravel's default app zone.
 * - Plain date `2026-12-31`: noon in Damascus, so it never shifts to another day when displayed.
 */
export function parseServerTimestamp(input: string): Date {
  let date: Date;
  if (ISO_WITH_ZONE.test(input)) {
    date = new Date(input);
  } else if (NAIVE_DATETIME.test(input)) {
    const [, day, time] = NAIVE_DATETIME.exec(input) ?? [];
    date = new Date(`${day ?? ''}T${time ?? ''}Z`);
  } else if (DATE_ONLY.test(input)) {
    date = new Date(`${input}T12:00:00+03:00`);
  } else {
    throw new InvalidTimestampError(input);
  }
  if (Number.isNaN(date.getTime())) throw new InvalidTimestampError(input);
  // Reject impossible calendar dates (2026-02-30) instead of letting an engine roll them over.
  const [year = '', month = '', day = ''] = input.slice(0, 10).split('-');
  const roundTrip = new Date(
    Date.UTC(Number.parseInt(year, 10), Number.parseInt(month, 10) - 1, Number.parseInt(day, 10)),
  );
  if (
    roundTrip.getUTCDate() !== Number.parseInt(day, 10) ||
    roundTrip.getUTCMonth() + 1 !== Number.parseInt(month, 10)
  ) {
    throw new InvalidTimestampError(input);
  }
  return date;
}

function toDate(value: Date | string): Date {
  return typeof value === 'string' ? parseServerTimestamp(value) : value;
}

/** "16 كانون الأول 2026"; with `weekday: true` → "الأربعاء، 16 كانون الأول 2026". */
export function formatDate(value: Date | string, options: { weekday?: boolean } = {}): string {
  return (options.weekday === true ? withWeekday : longDate).format(toDate(value));
}

/** "16 كانون الأول" (chart labels, rate history). */
export function formatMonthDay(value: Date | string): string {
  return monthDay.format(toDate(value));
}

/** "كانون الأول" (monthly chart labels). */
export function formatMonthName(value: Date | string): string {
  return monthName.format(toDate(value));
}

/** "11 كانون الأول 2026 في 10:59 م" style, Damascus time. */
export function formatDateTime(value: Date | string): string {
  return dateTime.format(toDate(value));
}

/** Calendar date in Damascus as `YYYY-MM-DD` (API `from`/`to` params). */
export function toIsoDate(value: Date): string {
  return isoParts.format(value);
}
