import { ar } from '@/core/i18n/ar';
import { Tile } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { Money } from '@/core/ui/money';
import type { StockImportResult } from '../api/schemas';
import { stockCopy } from '../copy';
import { columnName, type RowError } from './import-file';

const copy = stockCopy.import;
const th = 'py-2 pe-4 text-start font-medium';

/** The server's counts, as sent (nothing is counted in the browser). */
export function ImportSummary({ summary }: { summary: StockImportResult['summary'] }) {
  // v16: only for a file that changes recognition texts.
  const withTexts = summary.recognition_texts_changed > 0;
  const tiles = [
    [copy.rows, summary.rows],
    [copy.quantityChanged, summary.quantity_changed],
    [copy.costChanged, summary.cost_changed],
    ...(withTexts ? [[copy.textsChanged, summary.recognition_texts_changed] as const] : []),
    [copy.unchanged, summary.unchanged],
    [copy.errorsCount, summary.errors_count],
  ] as const;
  return (
    <dl
      aria-label={copy.summaryLabel}
      className={cn('grid gap-4', withTexts ? 'grid-cols-6' : 'grid-cols-5')}
    >
      {tiles.map(([label, value]) => (
        <Tile key={label} className="flex flex-col gap-1">
          <dt className="text-sm font-semibold text-muted">{label}</dt>
          <dd className="text-2xl font-bold text-ink tabular-nums">{value}</dd>
        </Tile>
      ))}
    </dl>
  );
}

function Cost({ value }: { value: StockImportResult['changes'][number]['cost_before'] }) {
  return value === null ? (
    <span className="text-muted">{ar.common.none}</span>
  ) : (
    <Money value={value} currency="usd" />
  );
}

const sameTexts = (change: StockImportResult['changes'][number]) =>
  change.recognition_texts_after === undefined ||
  JSON.stringify(change.recognition_texts_before) === JSON.stringify(change.recognition_texts_after);

/**
 * Each product that changes: quantity before → counted, cost before → after, and the new
 * recognition texts when the file changes any (v16).
 */
export function ImportChanges({ changes }: { changes: StockImportResult['changes'] }) {
  const withTexts = changes.some((change) => !sameTexts(change));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.changesCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className={th}>
              {copy.row}
            </th>
            <th scope="col" className={th}>
              {copy.product}
            </th>
            <th scope="col" className={th}>
              {copy.quantity}
            </th>
            <th scope="col" className={th}>
              {copy.cost}
            </th>
            {withTexts && (
              <th scope="col" className={th}>
                {copy.texts}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {changes.map((change) => (
            <tr key={change.row} className="border-b border-border last:border-b-0">
              <td className="py-3 pe-4 text-muted tabular-nums">{change.row}</td>
              <th scope="row" className="py-3 pe-4 text-start font-normal">
                <span className="flex flex-col">
                  <span className="font-semibold text-ink">{change.name}</span>
                  <span className="text-muted">{change.product_code}</span>
                </span>
              </th>
              <td className="py-3 pe-4 whitespace-nowrap tabular-nums">
                {change.quantity_before === change.quantity_after ? (
                  <span className="text-muted">{copy.sameValue}</span>
                ) : (
                  <span className="text-ink">
                    {change.quantity_before} ← <span className="font-bold">{change.quantity_after}</span>
                  </span>
                )}
              </td>
              <td className="py-3 pe-4 whitespace-nowrap">
                {change.cost_before === change.cost_after ? (
                  <span className="text-muted">{copy.sameValue}</span>
                ) : (
                  <span className="text-ink">
                    <Cost value={change.cost_before} /> ←{' '}
                    <span className="font-bold">
                      <Cost value={change.cost_after} />
                    </span>
                  </span>
                )}
              </td>
              {withTexts && (
                <td className="py-3 pe-4">
                  {sameTexts(change) ? (
                    <span className="text-muted">{copy.sameValue}</span>
                  ) : (
                    <ul className="flex flex-col font-bold text-ink">
                      {change.recognition_texts_after?.map((text) => (
                        <li key={text}>
                          <bdi dir="ltr">{text}</bdi>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Wrong rows: from a preview (`errors[]`) or from a refused save (`import_has_errors`). */
export function ImportErrors({ errors }: { errors: readonly RowError[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{copy.errorsCaption}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className={th}>
              {copy.row}
            </th>
            <th scope="col" className={th}>
              {copy.productCode}
            </th>
            <th scope="col" className={th}>
              {copy.problem}
            </th>
          </tr>
        </thead>
        <tbody>
          {errors.map((error, index) => (
            <tr
              key={`${String(error.row)}-${String(index)}`}
              className="border-b border-border last:border-b-0"
            >
              <th scope="row" className="py-3 pe-4 text-start font-normal text-ink tabular-nums">
                {error.row}
              </th>
              <td className="py-3 pe-4 text-ink">{error.productCode ?? ar.common.none}</td>
              <td className="py-3 text-danger-text">
                {error.column === null
                  ? error.message
                  : copy.inColumn(columnName(error.column) ?? '', error.message)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
