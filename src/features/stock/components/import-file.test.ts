import { describe, expect, it } from 'vitest';
import { stockCopy } from '../copy';
import { columnName, importFileProblem, rowErrorsFrom } from './import-file';

const copy = stockCopy.import;

describe('stock import file checks', () => {
  it('needs an .xlsx file of at most 5 MB', () => {
    expect(importFileProblem(null)).toBe(copy.fileRequired);
    expect(importFileProblem(new File(['a'], 'x.xls'))).toBe(copy.notXlsx);
    expect(importFileProblem(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'x.xlsx'))).toBe(copy.tooBig);
    expect(importFileProblem(new File([new Uint8Array(5 * 1024 * 1024)], 'X.XLSX'))).toBeNull();
  });

  it('reads import_has_errors keys rows.{n}.{column}, by row, and ignores other keys', () => {
    expect(
      rowErrorsFrom({
        'rows.4.quantity': ['سالبة'],
        'rows.3.product_code': ['غير موجود', 'مكرر'],
        file: ['لا علاقة'],
      }),
    ).toEqual([
      { row: 3, column: 'product_code', productCode: null, message: 'غير موجود' },
      { row: 3, column: 'product_code', productCode: null, message: 'مكرر' },
      { row: 4, column: 'quantity', productCode: null, message: 'سالبة' },
    ]);
  });

  it('names the known columns in Arabic and keeps an unknown one as written', () => {
    expect(columnName('cost')).toBe('التكلفة');
    expect(columnName('extra')).toBe('extra');
    expect(columnName(null)).toBeNull();
  });
});
