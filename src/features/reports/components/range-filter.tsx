import { TextField } from '@/core/ui/field';
import { SelectField } from '@/core/ui/select-field';
import { reportsCopy } from '../copy';
import { PRESETS, useReportRange } from './report-range';

const copy = reportsCopy.range;

/** The report period: a preset, or a custom from/to (kept in the URL, shared by every report). */
export function RangeFilter() {
  const { preset, from, to, range, change } = useReportRange();
  const invalid = preset === 'custom' && range === null;
  return (
    <div className="flex flex-wrap items-start gap-3 print:hidden">
      <SelectField
        label={copy.preset}
        className="w-44"
        value={preset}
        options={PRESETS.map((value) => ({ value, label: copy[value] }))}
        onChange={(event) => {
          change({ preset: PRESETS.find((p) => p === event.target.value) ?? 'month' });
        }}
      />
      {preset === 'custom' && (
        <>
          <TextField
            label={copy.from}
            type="date"
            className="w-44"
            value={from}
            max={to === '' ? undefined : to}
            error={invalid ? copy.invalid : undefined}
            onChange={(event) => {
              change({ preset, from: event.target.value, to });
            }}
          />
          <TextField
            label={copy.to}
            type="date"
            className="w-44"
            value={to}
            min={from === '' ? undefined : from}
            onChange={(event) => {
              change({ preset, from, to: event.target.value });
            }}
          />
        </>
      )}
    </div>
  );
}
