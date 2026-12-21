import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  // The form scrolls to the first error; full-page shots start from the top.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

async function openProducts(page: Page, query = '') {
  await signIn(page);
  await page.goto(`/products${query}`);
  await expect(page.getByRole('table', { name: 'المنتجات' })).toBeVisible();
  await settle(page);
}

test.describe('products & prices (Phase 2)', () => {
  test('products list', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await expect(page.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeVisible();
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('products-list.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('filters: main category, subcategory and low stock', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await page.getByLabel('الفئة الرئيسية').selectOption({ label: 'أسنان' });
    await page.getByLabel('مخزون منخفض').check();
    await expect(page.getByText('صفحة 1 من 1 · 4 نتيجة')).toBeVisible();
    await expect(page).toHaveURL(/\/products\?key=dental&low=1$/);
    await settle(page);
    await expect(page).toHaveScreenshot('products-filtered.png', { fullPage: true });
    await page.getByLabel('الحالة').selectOption({ label: 'غير نشط' });
    await expect(page.getByText('لا توجد منتجات تطابق البحث')).toBeVisible();
    await page.getByRole('button', { name: 'مسح عوامل التصفية' }).click();
    await expect(page.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
});
