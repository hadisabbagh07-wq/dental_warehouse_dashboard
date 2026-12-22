import { formatDateTime } from '@/core/dates';
import { formatRate } from '@/core/money';
import { Pill } from '@/core/ui/pill';
import type { ExchangeRate } from '../api/schemas';
import { ratesCopy } from '../copy';

const copy = ratesCopy.table;

interface RateHistoryTableProps {
  rates: readonly ExchangeRate[];
  /** The newest change of all (first row of page 1) is the rate in effect now. */
  currentId: number | undefined;
}

/** Every rate change, newest first: when, the rate, and who set it. */
export function RateHistoryTable({ rates, currentId }: RateHistoryTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.caption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.when}
            </th>
            <th scope="col" className="py-2 pe-4 text-start font-medium">
              {copy.rate}
            </th>
            <th scope="col" className="py-2 text-start font-medium">
              {copy.by}
            </th>
          </tr>
        </thead>
        <tbody>
          {rates.map((rate) => (
            <tr key={rate.id} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pe-4 text-start font-normal text-ink tabular-nums">
                {formatDateTime(rate.created_at)}
              </th>
              <td className="py-3 pe-4">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink tabular-nums">{formatRate(rate.usd_to_syp)}</span>
                  {rate.id === currentId && <Pill tone="primary">{copy.current}</Pill>}
                </span>
              </td>
              <td className="py-3 text-ink">
                {rate.set_by ? rate.set_by.name : <span className="text-muted">{copy.unknown}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
