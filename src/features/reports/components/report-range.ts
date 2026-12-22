import { useSearchParams } from 'react-router';
import { type DateRange, formatDate, lastNDays, thisMonth, thisWeek, today } from '@/core/dates';
import { reportsCopy } from '../copy';

export const PRESETS = ['today', 'week', 'month', 'last30', 'last90', 'custom'] as const;
export type RangePreset = (typeof PRESETS)[number];

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface ReportRange {
  preset: RangePreset;
  /** The range sent to the server; null while a custom range is incomplete or reversed. */
  range: DateRange | null;
  /** The custom dates as typed (empty for presets). */
  from: string;
  to: string;
}

/** Reads the period of every report from the URL (`range`, `from`, `to`); default: this month. */
export function readReportRange(params: URLSearchParams, now: Date): ReportRange {
  const raw = params.get('range');
  const preset: RangePreset = PRESETS.find((p) => p === raw) ?? 'month';
  if (preset !== 'custom') return { preset, range: presetRange(preset, now), from: '', to: '' };
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  // ISO dates compare correctly as text.
  const valid = DATE.test(from) && DATE.test(to) && from <= to;
  return { preset, range: valid ? { from, to } : null, from, to };
}

function presetRange(preset: Exclude<RangePreset, 'custom'>, now: Date): DateRange {
  switch (preset) {
    case 'today':
      return today(now);
    case 'week':
      return thisWeek(now);
    case 'month':
      return thisMonth(now);
    case 'last30':
      return lastNDays(30, now);
    case 'last90':
      return lastNDays(90, now);
  }
}

/** Writes a period back to the URL, keeping the other report filters. */
export function writeReportRange(
  params: URLSearchParams,
  next: { preset: RangePreset; from?: string; to?: string },
  now: Date,
): URLSearchParams {
  const out = new URLSearchParams(params);
  out.delete('from');
  out.delete('to');
  if (next.preset === 'month') out.delete('range');
  else out.set('range', next.preset);
  if (next.preset === 'custom') {
    // Starting a custom range from a preset keeps the dates the user was looking at.
    const current = readReportRange(params, now).range ?? thisMonth(now);
    out.set('from', next.from ?? current.from);
    out.set('to', next.to ?? current.to);
  }
  return out;
}

export function useReportRange() {
  const [params, setParams] = useSearchParams();
  const now = new Date();
  const value = readReportRange(params, now);
  const change = (next: { preset: RangePreset; from?: string; to?: string }) => {
    setParams((current) => writeReportRange(current, next, new Date()), { replace: true });
  };
  return { ...value, change };
}

/** "من 1 كانون الأول 2026 إلى 16 كانون الأول 2026" for a report header. */
export function periodText(range: DateRange): string {
  return reportsCopy.range.period(formatDate(range.from), formatDate(range.to));
}
