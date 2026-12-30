import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { stockMovementsDb } from '@/fake/db/stock-movements';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { stockCopy } from '../copy';

const copy = stockCopy.import;

function renderAsSuperAdmin() {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth('/stock/import', appRoutes());
}

const xlsx = (name: string, bytes = 10) =>
  new File([new Uint8Array(bytes)], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

async function choose(file: File) {
  const user = userEvent.setup({ applyAccept: false });
  await user.upload(await screen.findByLabelText(copy.file), file);
  return user;
}

describe('StockImportPage (v14)', () => {
  it('says the quantity is the counted quantity and lists the columns', async () => {
    renderAsSuperAdmin();
    expect(await screen.findByText(copy.countedNotAdded)).toBeVisible();
    expect(screen.getByText('product_code')).toBeVisible();
    expect(screen.getByText('cost_currency')).toBeVisible();
    expect(screen.getByRole('link', { name: 'استيراد الجرد' })).toHaveAttribute('aria-current', 'page');
  });

  it('checks the file in the browser first: chosen, .xlsx, at most 5 MB', async () => {
    renderAsSuperAdmin();
    const user = userEvent.setup({ applyAccept: false });
    await user.click(await screen.findByRole('button', { name: copy.preview }));
    expect(await screen.findByText(copy.fileRequired)).toBeVisible();
    await user.upload(screen.getByLabelText(copy.file), new File(['a'], 'stock.csv', { type: 'text/csv' }));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    expect(await screen.findByText(copy.notXlsx)).toBeVisible();
    await user.upload(screen.getByLabelText(copy.file), xlsx('big.xlsx', 5 * 1024 * 1024 + 1));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    expect(await screen.findByText(copy.tooBig)).toBeVisible();
  });

  it('previews without saving, then saves the counted quantities after a confirmation', async () => {
    const before = productsDb.all().map((p) => p.stock_quantity);
    renderAsSuperAdmin();
    const user = await choose(xlsx('stock.xlsx'));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    expect(await screen.findByRole('heading', { name: copy.previewTitle })).toBeVisible();
    const summary = screen.getByLabelText(copy.summaryLabel);
    expect(summary).toHaveTextContent(`${copy.rows}3`);
    expect(summary).toHaveTextContent(`${copy.quantityChanged}2`);
    expect(summary).toHaveTextContent(`${copy.costChanged}1`);
    expect(summary).toHaveTextContent(`${copy.unchanged}1`);
    const changes = screen.getByRole('table', { name: copy.changesCaption });
    const first = productsDb.all()[0];
    if (!first) throw new Error('fixture');
    const counted = first.stock_quantity + 4;
    expect(within(changes).getByRole('row', { name: new RegExp(first.name) })).toHaveTextContent(
      `${String(first.stock_quantity)} ← ${String(counted)}`,
    );
    // Nothing saved by the preview.
    expect(productsDb.all().map((p) => p.stock_quantity)).toEqual(before);

    await user.click(screen.getByRole('button', { name: copy.save }));
    const dialog = await screen.findByRole('dialog', { name: copy.confirmTitle });
    expect(dialog).toHaveTextContent(copy.confirmBody(2, 1, 0));
    await user.click(within(dialog).getByRole('button', { name: copy.confirm }));
    expect(await screen.findByRole('heading', { name: copy.savedTitle })).toBeVisible();
    expect(await screen.findByText('تم استيراد الملف.')).toBeVisible();
    expect(productsDb.all()[0]?.stock_quantity).toBe(counted);
    expect(productsDb.all()[1]?.prices.cost).toBe('1.75');
    expect(stockMovementsDb.forProduct(first.id)[0]).toMatchObject({ type: 'import', quantity: 4 });

    await user.click(screen.getByRole('button', { name: copy.another }));
    expect(screen.queryByRole('heading', { name: copy.savedTitle })).not.toBeInTheDocument();
    expect(screen.getByText(copy.noFile)).toBeVisible();
  });

  it('imports recognition texts alone (v16): preview, confirmation about the texts only, save', async () => {
    renderAsSuperAdmin();
    const user = await choose(xlsx('texts.xlsx'));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    expect(await screen.findByLabelText(copy.summaryLabel)).toHaveTextContent(`${copy.textsChanged}1`);
    const second = productsDb.all()[1];
    if (!second) throw new Error('fixture');
    const changes = screen.getByRole('table', { name: copy.changesCaption });
    expect(within(changes).getByRole('row', { name: new RegExp(second.name) })).toHaveTextContent(
      'Paracetamol 500REF 00123',
    );
    await user.click(screen.getByRole('button', { name: copy.save }));
    const dialog = await screen.findByRole('dialog', { name: copy.confirmTitle });
    expect(dialog).toHaveTextContent('تُستبدل نصوص التعرّف بالصورة في 1 منتج');
    expect(dialog).not.toHaveTextContent('الكمية المعدودة');
    await user.click(within(dialog).getByRole('button', { name: copy.confirm }));
    expect(await screen.findByRole('heading', { name: copy.savedTitle })).toBeVisible();
    expect(productsDb.all()[1]?.recognition_texts).toEqual(['Paracetamol 500', 'REF 00123']);
  });

  it('downloads the products file (v16), and shows the server message when refused', async () => {
    const files: Blob[] = [];
    const names: string[] = [];
    // jsdom has neither object URLs nor downloads.
    URL.createObjectURL = (file: Blob) => {
      files.push(file);
      return 'blob:products';
    };
    URL.revokeObjectURL = () => undefined;
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    renderAsSuperAdmin();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: copy.download }));
    await waitFor(() => {
      expect(names).toEqual(['products.xlsx']);
    });
    expect(files[0]?.size).toBe('fake xlsx'.length);

    server.use(http.get('*/products/export', () => fail(403, 'forbidden', 'ليس لديك صلاحية.')));
    await user.click(screen.getByRole('button', { name: copy.download }));
    expect(await screen.findByText('ليس لديك صلاحية.')).toBeVisible();
    expect(names).toHaveLength(1);
    click.mockRestore();
  });

  it('lists the wrong rows of a preview and does not offer to save', async () => {
    renderAsSuperAdmin();
    const user = await choose(xlsx('stock-errors.xlsx'));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    expect(await screen.findByText(copy.fixErrors)).toBeVisible();
    const errors = screen.getByRole('table', { name: copy.errorsCaption });
    expect(within(errors).getByRole('row', { name: /^3/ })).toHaveTextContent('99999ما في منتج بهالرمز.');
    expect(screen.getByRole('button', { name: copy.save })).toBeDisabled();
  });

  it('shows import_file_invalid under the file field', async () => {
    renderAsSuperAdmin();
    const user = await choose(xlsx('missing-columns.xlsx'));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    expect(await screen.findByText('أعمدة ناقصة بالملف: product_code، quantity، cost')).toBeVisible();
    expect(screen.getByLabelText(copy.file)).toHaveAttribute('aria-invalid', 'true');
  });

  it('lists the rows of an import_has_errors refusal on save; nothing is saved', async () => {
    const preview = {
      dry_run: true,
      summary: { rows: 1, quantity_changed: 1, cost_changed: 0, unchanged: 0, errors_count: 0 },
      changes: [
        {
          row: 2,
          product_id: 1,
          product_code: 'DEN-021',
          name: 'كومبوزيت',
          quantity_before: 6,
          quantity_after: 8,
          cost_before: null,
          cost_after: null,
        },
      ],
      errors: [],
    };
    let calls = 0;
    server.use(
      http.post('*/products/import', async ({ request }) => {
        calls += 1;
        const form = await request.formData();
        if (form.get('dry_run') !== '0')
          return new Response(
            JSON.stringify({ success: true, code: 200, message: 'معاينة', data: preview }),
            {
              headers: { 'Content-Type': 'application/json' },
            },
          );
        return fail(422, 'import_has_errors', 'في سطر غلط وما انحفظ شي.', {
          'rows.2.quantity': ['الكمية لازم تكون رقم صحيح.'],
        });
      }),
    );
    renderAsSuperAdmin();
    const user = await choose(xlsx('stock.xlsx'));
    await user.click(screen.getByRole('button', { name: copy.preview }));
    await user.click(await screen.findByRole('button', { name: copy.save }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: copy.confirm }));
    expect(await screen.findByText('في سطر غلط وما انحفظ شي.')).toBeVisible();
    const errors = screen.getByRole('table', { name: copy.errorsCaption });
    expect(errors).toHaveTextContent('الكمية: الكمية لازم تكون رقم صحيح.');
    await waitFor(() => {
      expect(calls).toBe(2); // never retried
    });
  });
});

describe('StockImportPage units (proposed v15, fake-only)', () => {
  it('says the quantities are in the base unit only when units are on', async () => {
    capabilities.units = false;
    renderAsSuperAdmin();
    await screen.findByText(copy.countedNotAdded);
    expect(screen.queryByText(copy.baseUnitNote)).not.toBeInTheDocument();
  });

  it('shows the base unit note with units on', async () => {
    capabilities.units = true;
    renderAsSuperAdmin();
    expect(await screen.findByText(copy.baseUnitNote)).toBeVisible();
  });
});
