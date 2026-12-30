import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
}

async function openStock(page: Page, path = '/stock') {
  await signIn(page);
  await page.goto(path);
  await expect(page.getByLabel('ملخص المخزون')).toContainText('$5,043.30');
  await expect(page.getByRole('table', { name: 'مخزون المنتجات' })).toBeVisible();
  await settle(page);
}

test.describe('stock (Phase 4a)', () => {
  test('stock list with the inventory summary', async ({ page, consoleErrors }) => {
    await openStock(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('stock-list.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('low stock only', async ({ page, consoleErrors }) => {
    await openStock(page);
    await page.getByLabel('مخزون منخفض فقط').check();
    await expect(page.getByText('صفحة 1 من 1 · 5 نتيجة')).toBeVisible();
    await expect(page).toHaveURL(/\/stock\?low=1$/);
    await settle(page);
    await expect(page).toHaveScreenshot('stock-low.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('add stock: the reason is required', async ({ page, consoleErrors }) => {
    await openStock(page, '/stock?low=1');
    await page.getByRole('button', { name: 'إضافة كمية: كومبوزيت ضوئي فيلتك Z350' }).click();
    const dialog = page.getByRole('dialog', { name: 'إضافة كمية إلى «كومبوزيت ضوئي فيلتك Z350»' });
    await dialog.getByLabel('الكمية المضافة').fill('12');
    await dialog.getByRole('button', { name: 'إضافة الكمية' }).click();
    await expect(dialog.getByText('اكتب سبب التعديل.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('stock-add-error.png');
    await dialog.getByLabel('السبب').fill('جرد آخر الشهر');
    await dialog.getByRole('button', { name: 'إضافة الكمية' }).click();
    await expect(dialog).toBeHidden();
    // 6 + 12 = 18 > alert 10: no longer low, so it leaves the filtered list.
    await expect(page.getByText('صفحة 1 من 1 · 4 نتيجة')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('product stock and movements', async ({ page, consoleErrors }) => {
    await openStock(page);
    await page.getByRole('link', { name: 'الحركات: كومبوزيت ضوئي فيلتك Z350' }).click();
    await expect(page.getByRole('table', { name: 'حركات المخزون' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('stock-product.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });
});

test.describe('stock import (v14)', () => {
  test('preview of a file: counted quantities and the new cost, nothing saved yet', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/stock/import');
    await page.getByLabel('ملف الجرد').setInputFiles({
      name: 'stock.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fake'),
    });
    await page.getByRole('button', { name: 'معاينة الملف' }).click();
    await expect(page.getByRole('heading', { name: 'معاينة: لم يُحفظ شيء بعد' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('stock-import-preview.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('a file with wrong rows: the rows and their problems, no save', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/stock/import');
    await page.getByLabel('ملف الجرد').setInputFiles({
      name: 'stock-errors.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fake'),
    });
    await page.getByRole('button', { name: 'معاينة الملف' }).click();
    await expect(page.getByRole('table', { name: 'أسطر الملف التي فيها أخطاء' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'حفظ التعديلات' })).toBeDisabled();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('stock-import-errors.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('a file with recognition texts only, and the products download (v16)', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/stock/import');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'تنزيل المنتجات Excel' }).click();
    expect((await download).suggestedFilename()).toBe('products.xlsx');
    await page.getByLabel('ملف الجرد').setInputFiles({
      name: 'texts.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fake'),
    });
    await page.getByRole('button', { name: 'معاينة الملف' }).click();
    await expect(page.getByText('REF 00123')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('stock-import-texts.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });
});
