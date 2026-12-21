import { describe, expect, it } from 'vitest';
import {
  daysSince,
  formatDate,
  formatDateTime,
  formatMonthDay,
  formatMonthName,
  lastNDays,
  recentPeriods,
  parseServerTimestamp,
  thisMonth,
  thisWeek,
  toIsoDate,
  today,
} from './index';

// Wednesday 16 Dec 2026, 10:00 in Damascus (UTC+3).
const NOW = new Date('2026-12-16T07:00:00Z');

describe('formatting (ar-SY, Asia/Damascus, Latin digits)', () => {
  it('uses Levantine month names', () => {
    expect(formatDate('2026-12-11T19:59:30+00:00')).toBe('11 كانون الأول 2026');
    expect(formatDate(new Date('2026-11-26T10:00:00Z'))).toBe('26 تشرين الثاني 2026');
    expect(formatMonthDay('2026-12-03')).toBe('3 كانون الأول');
  });

  it('adds the weekday when asked', () => {
    expect(formatDate(NOW, { weekday: true })).toBe('الأربعاء، 16 كانون الأول 2026');
  });

  it('converts to Damascus time (late UTC evening is the next day)', () => {
    expect(formatDate('2026-12-11T22:30:00+00:00')).toBe('12 كانون الأول 2026');
    expect(toIsoDate(new Date('2026-12-31T21:30:00Z'))).toBe('2027-01-01');
  });

  it('formats date and time with Latin digits', () => {
    const text = formatDateTime('2026-12-11T19:59:30+00:00');
    expect(text).toContain('11 كانون الأول 2026');
    expect(text).toMatch(/10:59/);
    expect(text).not.toMatch(/[٠-٩]/);
  });
});

describe('parseServerTimestamp', () => {
  it('reads ISO 8601 with offset', () => {
    expect(parseServerTimestamp('2026-12-11T19:59:30+00:00').toISOString()).toBe('2026-12-11T19:59:30.000Z');
    expect(parseServerTimestamp('2026-12-11T19:59Z').toISOString()).toBe('2026-12-11T19:59:00.000Z');
  });

  it('reads zone-less timestamps as UTC (BF-13)', () => {
    expect(parseServerTimestamp('2026-11-16 11:15:00').toISOString()).toBe('2026-11-16T11:15:00.000Z');
  });

  it('keeps plain dates on the same calendar day', () => {
    expect(toIsoDate(parseServerTimestamp('2026-12-31'))).toBe('2026-12-31');
  });

  it.each([
    '',
    '16/12/2026',
    '2026-13-45T00:00:00Z',
    '2026-02-30',
    '2026-02-30T10:00:00+00:00',
    '2026-04-31 10:00:00',
    'yesterday',
  ])('rejects %j', (input) => {
    expect(() => parseServerTimestamp(input)).toThrow();
  });
});

describe('report ranges', () => {
  it('today', () => {
    expect(today(NOW)).toEqual({ from: '2026-12-16', to: '2026-12-16' });
  });

  it('this week starts on Saturday', () => {
    expect(thisWeek(NOW)).toEqual({ from: '2026-12-12', to: '2026-12-16' });
    // Saturday itself starts a new week.
    expect(thisWeek(new Date('2026-12-19T09:00:00Z'))).toEqual({ from: '2026-12-19', to: '2026-12-19' });
    // Friday is the last day of the week.
    expect(thisWeek(new Date('2026-12-18T09:00:00Z'))).toEqual({ from: '2026-12-12', to: '2026-12-18' });
  });

  it('uses the Damascus day, not UTC', () => {
    // 22:30 UTC Friday = 01:30 Saturday in Damascus.
    expect(thisWeek(new Date('2026-12-18T22:30:00Z'))).toEqual({ from: '2026-12-19', to: '2026-12-19' });
  });

  it('this month', () => {
    expect(thisMonth(NOW)).toEqual({ from: '2026-12-01', to: '2026-12-16' });
  });

  it('last N days, including today', () => {
    expect(lastNDays(30, NOW)).toEqual({ from: '2026-11-17', to: '2026-12-16' });
    expect(lastNDays(1, NOW)).toEqual({ from: '2026-12-16', to: '2026-12-16' });
    expect(() => lastNDays(0, NOW)).toThrow(RangeError);
  });

  it('days since a server timestamp', () => {
    expect(daysSince('2026-11-16 11:15:00', NOW)).toBe(30);
    expect(daysSince('2026-12-16T00:30:00+00:00', NOW)).toBe(0);
  });
});

describe('recent periods (chart axes)', () => {
  it('days: the last N days, oldest first', () => {
    const { range, starts } = recentPeriods('day', 3, NOW);
    expect(starts).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
    expect(range).toEqual({ from: '2026-12-14', to: '2026-12-16' });
  });

  it('weeks start on Saturday', () => {
    // 16 Dec 2026 is a Wednesday; its week started Saturday 12 Dec.
    const { range, starts } = recentPeriods('week', 3, NOW);
    expect(starts).toEqual(['2026-11-28', '2026-12-05', '2026-12-12']);
    expect(range).toEqual({ from: '2026-11-28', to: '2026-12-16' });
  });

  it('months start on the 1st, across a year boundary', () => {
    const { starts } = recentPeriods('month', 13, NOW);
    expect(starts[0]).toBe('2025-12-01');
    expect(starts.at(-1)).toBe('2026-12-01');
    expect(starts).toHaveLength(13);
  });

  it('rejects a bad count', () => {
    expect(() => recentPeriods('day', 0, NOW)).toThrow(RangeError);
  });

  it('month names', () => {
    expect(formatMonthName('2026-12-01')).toBe('كانون الأول');
  });
});
