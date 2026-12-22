import { describe, expect, it } from 'vitest';
import { readReportRange, writeReportRange } from './report-range';

// 16 Dec 2026, 10:00 in Damascus (a Wednesday; the week started on Saturday 12 Dec).
const NOW = new Date('2026-12-16T07:00:00Z');
const read = (query: string) => readReportRange(new URLSearchParams(query), NOW);

describe('readReportRange', () => {
  it('defaults to this month', () => {
    expect(read('')).toEqual({
      preset: 'month',
      range: { from: '2026-12-01', to: '2026-12-16' },
      from: '',
      to: '',
    });
    expect(read('range=nonsense').preset).toBe('month');
  });

  it('resolves each preset in Damascus, weeks from Saturday', () => {
    expect(read('range=today').range).toEqual({ from: '2026-12-16', to: '2026-12-16' });
    expect(read('range=week').range).toEqual({ from: '2026-12-12', to: '2026-12-16' });
    expect(read('range=last30').range).toEqual({ from: '2026-11-17', to: '2026-12-16' });
    expect(read('range=last90').range).toEqual({ from: '2026-09-18', to: '2026-12-16' });
  });

  it('accepts a complete custom range, including a single day', () => {
    expect(read('range=custom&from=2026-10-01&to=2026-10-31').range).toEqual({
      from: '2026-10-01',
      to: '2026-10-31',
    });
    expect(read('range=custom&from=2026-10-05&to=2026-10-05').range).toEqual({
      from: '2026-10-05',
      to: '2026-10-05',
    });
  });

  it('has no range while a custom range is incomplete or reversed', () => {
    expect(read('range=custom&from=2026-10-01').range).toBeNull();
    expect(read('range=custom&from=2026-10-31&to=2026-10-01').range).toBeNull();
    expect(read('range=custom&from=2026-1-1&to=2026-10-01').range).toBeNull();
    expect(read('range=custom&from=2026-10-31&to=2026-10-01')).toMatchObject({
      from: '2026-10-31',
      to: '2026-10-01',
    });
  });
});

describe('writeReportRange', () => {
  const write = (query: string, next: Parameters<typeof writeReportRange>[1]) =>
    writeReportRange(new URLSearchParams(query), next, NOW).toString();

  it('keeps other params and drops the default preset', () => {
    expect(write('range=week&x=1', { preset: 'month' })).toBe('x=1');
    expect(write('', { preset: 'last30' })).toBe('range=last30');
  });

  it('starts a custom range from the dates on screen', () => {
    expect(write('range=week', { preset: 'custom' })).toBe('range=custom&from=2026-12-12&to=2026-12-16');
    expect(
      write('range=custom&from=2026-10-01&to=2026-10-31', {
        preset: 'custom',
        from: '2026-10-10',
        to: '2026-10-31',
      }),
    ).toBe('range=custom&from=2026-10-10&to=2026-10-31');
  });

  it('leaves a preset without custom dates', () => {
    expect(write('range=custom&from=2026-10-01&to=2026-10-31', { preset: 'today' })).toBe('range=today');
  });
});
