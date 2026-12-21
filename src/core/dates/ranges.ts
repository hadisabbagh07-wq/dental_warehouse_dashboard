import { TZDate } from '@date-fns/tz';
import { addDays, addMonths, addWeeks, differenceInCalendarDays, startOfMonth, startOfWeek } from 'date-fns';
import { DAMASCUS_TZ, parseServerTimestamp, toIsoDate } from './format';

/** Inclusive calendar range in Damascus, as sent to report endpoints (`from`, `to`). */
export interface DateRange {
  from: string;
  to: string;
}

/** Weeks start on Saturday (decision Q4). */
const WEEK_STARTS_ON = 6;

function inDamascus(now: Date): TZDate {
  return new TZDate(now.getTime(), DAMASCUS_TZ);
}

export function today(now: Date): DateRange {
  const day = toIsoDate(now);
  return { from: day, to: day };
}

/** Saturday of the current week → today. */
export function thisWeek(now: Date): DateRange {
  const start = startOfWeek(inDamascus(now), { weekStartsOn: WEEK_STARTS_ON });
  return { from: toIsoDate(start), to: toIsoDate(now) };
}

/** 1st of the current month → today. */
export function thisMonth(now: Date): DateRange {
  return { from: toIsoDate(startOfMonth(inDamascus(now))), to: toIsoDate(now) };
}

/** The last `days` calendar days including today ("آخر 30 يوماً"). */
export function lastNDays(days: number, now: Date): DateRange {
  if (!Number.isInteger(days) || days < 1) throw new RangeError('days must be a whole number ≥ 1');
  return { from: toIsoDate(addDays(inDamascus(now), -(days - 1))), to: toIsoDate(now) };
}

/** Whole calendar days (Damascus) from a server timestamp to `now`, e.g. debt age "74 يوماً". */
export function daysSince(timestamp: string, now: Date): number {
  return differenceInCalendarDays(inDamascus(now), inDamascus(parseServerTimestamp(timestamp)));
}

export type PeriodGroup = 'day' | 'week' | 'month';

/**
 * The last `count` periods up to today, oldest first: their first days (`starts`) and the
 * report range that covers them (`from` = first start, `to` = today). Used to place the
 * server's series on a fixed axis; days without sales simply have no bar.
 */
export function recentPeriods(
  group: PeriodGroup,
  count: number,
  now: Date,
): { range: DateRange; starts: string[] } {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('count must be a whole number ≥ 1');
  const zoned = inDamascus(now);
  const current =
    group === 'day'
      ? zoned
      : group === 'week'
        ? startOfWeek(zoned, { weekStartsOn: WEEK_STARTS_ON })
        : startOfMonth(zoned);
  const step = group === 'day' ? addDays : group === 'week' ? addWeeks : addMonths;
  const starts = Array.from({ length: count }, (_, i) => toIsoDate(step(current, i - (count - 1))));
  return { range: { from: starts[0] ?? toIsoDate(now), to: toIsoDate(now) }, starts };
}
