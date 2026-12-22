import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function openOverview(page: Page) {
  await signIn(page);
  await expect(page.getByTestId('sales-chart')).toBeVisible();
  await expect(page.getByText('13,000 ل.س').first()).toBeVisible();
  await waitForFonts(page);
  await page.mouse.move(0, 0);
}

test.describe('overview (Phase 1)', () => {
  test('KPI row and sales chart', async ({ page, consoleErrors }) => {
    await openOverview(page);
    await expect(page.getByRole('heading', { level: 2, name: 'مبيعات اليوم' })).toBeVisible();
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('overview.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('product lists and stock alerts (Phase 1b)', async ({ page, consoleErrors }) => {
    await openOverview(page);
    await expect(page.getByRole('list', { name: 'الأكثر مبيعاً' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'الأكثر ربحاً' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'منتجات راكدة' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'تنبيهات المخزون' })).toBeVisible();
    await expect(page.getByTestId('overview-products')).toHaveScreenshot('overview-products.png');
    await expect(
      page.getByRole('heading', { name: 'تنبيهات المخزون' }).locator('xpath=ancestor::section[1]'),
    ).toHaveScreenshot('low-stock.png');
    await page.getByRole('link', { name: 'فاتورة شراء' }).click();
    await expect(page).toHaveURL(/\/stock$/);
    expect(consoleErrors).toEqual([]);
  });

  test('debts, workers and rate history (Phase 1c)', async ({ page, consoleErrors }) => {
    await openOverview(page);
    const debts = page
      .getByRole('heading', { level: 2, name: 'الديون' })
      .locator('xpath=ancestor::section[1]');
    await expect(debts.getByRole('table', { name: 'أكبر المدينين' })).toBeVisible();
    await expect(debts).toHaveScreenshot('debts.png');
    const workers = page.getByRole('table', { name: 'أداء العمال هذا الشهر' });
    await expect(workers).toBeVisible();
    await expect(workers.locator('xpath=ancestor::section[1]')).toHaveScreenshot('workers.png');
    const rates = page.getByRole('list', { name: 'آخر التغييرات' });
    await expect(rates).toBeVisible();
    await expect(page.getByTestId('rate-chart')).toBeVisible();
    await expect(rates.locator('xpath=ancestor::section[1]')).toHaveScreenshot('rate-history.png');
    expect(consoleErrors).toEqual([]);
  });

  test('chart: daily in dollars', async ({ page }) => {
    await openOverview(page);
    await page.getByRole('button', { name: 'يومي' }).click();
    await page.getByRole('button', { name: 'بالدولار' }).click();
    await expect(page.getByText(/^اليوم: \$/)).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page.getByTestId('sales-chart').locator('..')).toHaveScreenshot('sales-chart-daily-usd.png');
  });

  test('exchange rate: edit, validate, save', async ({ page, consoleErrors }) => {
    await openOverview(page);
    await page.getByRole('button', { name: 'تعديل السعر' }).click();
    const dialog = page.getByRole('dialog', { name: 'تعديل سعر الدولار' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('سعر الدولار الجديد (ل.س)')).toBeFocused();
    await dialog.getByRole('button', { name: 'مراجعة التغيير' }).click();
    await expect(dialog.getByText('أدخل سعر الدولار.')).toBeVisible();
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('rate-dialog-error.png');

    await dialog.getByLabel('سعر الدولار الجديد (ل.س)').fill('13250');
    await dialog.getByRole('button', { name: 'مراجعة التغيير' }).click();
    await expect(dialog.getByRole('group', { name: 'من 13,000 إلى 13,250 ل.س' })).toBeVisible();
    await dialog.getByRole('button', { name: 'اعتماد السعر الجديد' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').getByText('تم تحديث سعر الصرف')).toBeVisible();
    await expect(page.getByText('13,250 ل.س').first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('exchange rate dialog closes with Escape and returns focus', async ({ page }) => {
    await openOverview(page);
    const open = page.getByRole('button', { name: 'تعديل السعر' });
    await open.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(open).toBeFocused();
  });
});
