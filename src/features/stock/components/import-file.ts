import { STOCK_IMPORT_MAX_BYTES } from '../api/schemas';
import { stockCopy } from '../copy';

const copy = stockCopy.import;

/** Checks the browser can make before sending (the server checks again): .xlsx, ≤ 5 MB. */
export function importFileProblem(file: File | null): string | null {
  if (file === null) return copy.fileRequired;
  if (!file.name.toLowerCase().endsWith('.xlsx')) return copy.notXlsx;
  if (file.size > STOCK_IMPORT_MAX_BYTES) return copy.tooBig;
  return null;
}

export interface RowError {
  row: number;
  /** The file column (`product_code`, `quantity`, …), or null when the server didn't name one. */
  column: string | null;
  productCode: string | null;
  message: string;
}

const COLUMN_NAMES: Record<string, string> = {
  product_code: 'رمز المنتج',
  quantity: 'الكمية',
  cost: 'التكلفة',
  cost_currency: 'عملة التكلفة',
  recognition_texts: 'نصوص التعرّف بالصورة',
};

/** The Arabic name of a file column; an unknown one is shown as written in the file. */
export const columnName = (column: string | null) =>
  column === null ? null : (COLUMN_NAMES[column] ?? column);

/** `import_has_errors` (422): `errors["rows.{n}.{column}"]` → one entry per message, by row. */
export function rowErrorsFrom(fieldErrors: Readonly<Record<string, readonly string[]>>): RowError[] {
  const rows: RowError[] = [];
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const match = /^rows\.(\d+)\.(.+)$/.exec(key);
    if (!match) continue;
    for (const message of messages)
      rows.push({
        row: Number.parseInt(match[1] ?? '0', 10),
        column: match[2] ?? null,
        productCode: null,
        message,
      });
  }
  return rows.sort((a, b) => a.row - b.row);
}
