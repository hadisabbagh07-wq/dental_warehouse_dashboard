import { http, type HttpHandler, HttpResponse } from 'msw';
import { type FakeProduct, productsDb } from '../db/products';
import { stockMovementsDb } from '../db/stock-movements';
import { authDb } from '../db/users';
import { raw } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

const MAX_BYTES = 5 * 1024 * 1024;
const MISSING_COLUMNS = 'أعمدة ناقصة بالملف: product_code، quantity، cost';
const NOT_XLSX = 'الملف لازم يكون Excel بصيغة xlsx.';
const TOO_BIG = 'حجم الملف أكبر من 5 ميغابايت.';
const timestamp = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');

interface Row {
  row: number;
  product: FakeProduct;
  counted: number;
  /** New cost in USD, or null to keep it. */
  cost: string | null;
  /** v16: undefined = the file has no `recognition_texts` column; [] = an empty cell (no change). */
  texts?: string[];
}

/**
 * The fake API can't read Excel (no spreadsheet package in the dashboard): it decides by the file
 * NAME, enough to show every state of the page.
 * - `…missing-columns….xlsx` → 422 `import_file_invalid`
 * - `…errors….xlsx` → a preview with two wrong rows; saving → 422 `import_has_errors`
 * - `…texts….xlsx` → `product_code` + `recognition_texts` only: product 2 gets two texts, product 1
 *   keeps its own (empty cell)
 * - any other `.xlsx` → three rows: product 1 counted +4, product 2 counted −2 with a new cost,
 *   product 3 unchanged
 */
function rowsFor(name: string): Row[] {
  const [first, second, third] = productsDb.all();
  if (!first || !second || !third) return [];
  if (name.includes('texts'))
    return [
      { row: 2, product: first, counted: first.stock_quantity, cost: null, texts: [] },
      {
        row: 3,
        product: second,
        counted: second.stock_quantity,
        cost: null,
        texts: ['Paracetamol 500', 'REF 00123'],
      },
    ];
  return [
    { row: 2, product: first, counted: first.stock_quantity + 4, cost: null },
    { row: 3, product: second, counted: Math.max(0, second.stock_quantity - 2), cost: '1.75' },
    { row: 4, product: third, counted: third.stock_quantity, cost: null },
  ];
}

const WRONG_ROWS = [
  { row: 3, product_code: '99999', column: 'product_code', message: 'ما في منتج بهالرمز.' },
  {
    row: 4,
    product_code: 'DEN-021',
    column: 'quantity',
    message: 'الكمية «-3» لازم تكون رقم صحيح من صفر وطالع.',
  },
];

function preview(rows: Row[], dryRun: boolean, withErrors: boolean) {
  const changes = rows
    .filter(
      (r) =>
        r.counted !== r.product.stock_quantity ||
        (r.cost !== null && r.cost !== r.product.prices.cost) ||
        (r.texts ?? []).length > 0,
    )
    .map((r) => ({
      row: r.row,
      product_id: r.product.id,
      product_code: r.product.product_code,
      name: r.product.name,
      quantity_before: r.product.stock_quantity,
      quantity_after: r.counted,
      cost_before: raw(r.product.prices.cost),
      cost_after: raw(r.cost ?? r.product.prices.cost),
      ...(r.texts
        ? {
            recognition_texts_before: r.product.recognition_texts ?? [],
            recognition_texts_after: r.texts,
          }
        : {}),
    }));
  const used = withErrors ? changes.slice(0, 1) : changes;
  return {
    dry_run: dryRun,
    summary: {
      rows: rows.length,
      quantity_changed: used.filter((c) => c.quantity_before !== c.quantity_after).length,
      cost_changed: used.filter((c) => c.cost_before.text !== c.cost_after.text).length,
      recognition_texts_changed: used.filter((c) => 'recognition_texts_after' in c).length,
      unchanged: withErrors ? 0 : rows.length - changes.length,
      errors_count: withErrors ? WRONG_ROWS.length : 0,
    },
    changes: used,
    errors: withErrors
      ? WRONG_ROWS.map(({ row, product_code, message }) => ({ row, product_code, message }))
      : [],
  };
}

/** `POST /products/import?type=stock` (v14, super admin). Registered before `POST /products/:id`. */
export const stockImportHandlers: HttpHandler[] = [
  // v16: a file, not JSON (placeholder bytes: the fake can't write Excel). Before `GET /products/:id`.
  http.get(`${API}/products/export`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return new HttpResponse('fake xlsx', {
      headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    });
  }),
  http.post(`${API}/products/import`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    if (authDb.userForToken(bearerToken(request))?.role !== 'super_admin')
      return fail(403, 'forbidden', 'ليس لديك صلاحية لتنفيذ هذا الإجراء.');
    if (new URL(request.url).searchParams.get('type') !== 'stock')
      return fail(422, 'validation_failed', 'نوع الاستيراد غير صالح.', { type: ['نوع الاستيراد غير صالح.'] });
    const form = await request.formData();
    const file = form.get('file');
    const invalid = (message: string) => fail(422, 'import_file_invalid', message, { file: [message] });
    // Duck-typed: in tests the File class of the page (jsdom) and of the request (Node) differ.
    if (file === null || typeof file === 'string') return invalid('اختر ملف Excel.');
    const name = file.name.toLowerCase();
    if (!name.endsWith('.xlsx')) return invalid(NOT_XLSX);
    if (file.size > MAX_BYTES) return invalid(TOO_BIG);
    if (name.includes('missing-columns')) return invalid(MISSING_COLUMNS);

    const save = form.get('dry_run') === '0';
    const withErrors = name.includes('errors');
    const rows = rowsFor(name);
    if (!save) return ok(preview(rows, true, withErrors), 'معاينة بس، ما انحفظ شي.');
    if (withErrors) {
      const errors = Object.fromEntries(
        WRONG_ROWS.map((wrong) => [`rows.${String(wrong.row)}.${wrong.column}`, [wrong.message]]),
      );
      return fail(
        422,
        'import_has_errors',
        `في ${String(WRONG_ROWS.length)} سطر غلط بالملف وما انحفظ شي. صلّحهم وجرّب مرة تانية.`,
        errors,
      );
    }
    const result = preview(rows, false, false);
    const user = authDb.userForToken(bearerToken(request));
    for (const r of rows) {
      const difference = r.counted - r.product.stock_quantity;
      if (difference !== 0)
        stockMovementsDb.record({
          product_id: r.product.id,
          user: { id: user?.id ?? 0, name: user?.name ?? '' },
          quantity: difference,
          type: 'import',
          source: 'manual',
          invoice_id: null,
          purchase_invoice_id: null,
          note: `استيراد ملف ${file.name}`,
          created_at: timestamp(),
        });
      if (r.texts && r.texts.length > 0) productsDb.update(r.product.id, { recognition_texts: r.texts });
      if (r.cost !== null) productsDb.update(r.product.id, { prices: { ...r.product.prices, cost: r.cost } });
    }
    return ok(result, 'تم استيراد الملف.');
  }),
];
