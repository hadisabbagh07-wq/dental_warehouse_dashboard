import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('purchases (Phase 4b)', () => {
  test('purchase invoices list', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/stock');
    await page.getByRole('link', { name: 'فواتير الشراء' }).click();
    await expect(page.getByRole('table', { name: 'فواتير الشراء' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('purchases-list.png', { fullPage: true });
    await page.getByLabel('الحالة').selectOption({ label: 'ملغاة' });
    await expect(page.getByText('صفحة 1 من 1 · 1 نتيجة')).toBeVisible();
    await expect(page).toHaveURL(/status=cancelled/);
    expect(consoleErrors).toEqual([]);
  });

  test('purchase details and the cancel confirmation', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/stock/purchases');
    await page.getByRole('link', { name: 'PUR-202612-00001' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'PUR-202612-00001' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('purchase-details.png', { fullPage: true });
    await page.getByRole('button', { name: 'إلغاء فاتورة الشراء' }).click();
    const dialog = page.getByRole('dialog', { name: 'إلغاء فاتورة الشراء PUR-202612-00001؟' });
    await expect(dialog).toContainText('باراسيتامول 500 ملغ−200');
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('purchase-cancel.png');
    await dialog.getByRole('button', { name: 'إلغاء PUR-202612-00001' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('ملغاة', { exact: true })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('new purchase: errors, then saved with the server totals', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/stock/purchases/new');
    await page.getByLabel('ابحث عن منتج').fill('كومبوزيت');
    await page.getByRole('button', { name: 'إضافة كومبوزيت ضوئي فيلتك Z350' }).click();
    await page.getByLabel('باركود أو رمز المنتج').fill('LAB-012');
    await page.getByLabel('باركود أو رمز المنتج').press('Enter');
    await expect(page.getByRole('group', { name: 'سطر أنابيب جمع الدم EDTA' })).toBeVisible();
    await page.getByRole('button', { name: 'حفظ فاتورة الشراء' }).click();
    await expect(page.getByText('أدخل اسم المورد.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('purchase-new-errors.png', { fullPage: true });
    await page.getByLabel('اسم المورد').fill('مستودع الشام');
    for (const [name, quantity, cost] of [
      ['كومبوزيت ضوئي فيلتك Z350', '10', '30.25'],
      ['أنابيب جمع الدم EDTA', '50', '0.18'],
    ] as const) {
      const line = page.getByRole('group', { name: `سطر ${name}` });
      await line.getByLabel('الكمية').fill(quantity);
      await line.getByLabel('سعر الشراء للوحدة (دولار)').fill(cost);
    }
    await page.getByRole('button', { name: 'حفظ فاتورة الشراء' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'PUR-202612-00004' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'الأصناف' })).toContainText('$311.50');
    expect(consoleErrors).toEqual([]);
  });
});
