import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  // A tab's colour transition after a click must end before axe measures contrast.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
}

const tabs = (page: Page) => page.getByRole('navigation', { name: 'أقسام التقارير' });

async function shot(page: Page, table: string, name: string) {
  await expect(page.getByRole('table', { name: table })).toBeVisible();
  await settle(page);
  await expectNoA11yViolations(page);
  await expect(page).toHaveScreenshot(name, { fullPage: true });
}

test.describe('reports (Phase 9)', () => {
  test('sales by period: day, week, month and a custom range', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page
      .getByRole('navigation', { name: 'القائمة الرئيسية' })
      .getByRole('link', { name: 'التقارير' })
      .click();
    await expect(page).toHaveURL(/\/reports$/);
    await shot(page, 'المبيعات حسب الفترة', 'reports-sales-day.png');
    await page.getByRole('button', { name: 'أسبوعي' }).click();
    await expect(page.getByRole('rowheader', { name: /^أسبوع / }).first()).toBeVisible();
    await page.getByLabel('الفترة', { exact: true }).selectOption('last90');
    await page.getByRole('button', { name: 'شهري' }).click();
    await expect(page.getByRole('rowheader', { name: 'أيلول 2026', exact: true })).toBeVisible();
    await shot(page, 'المبيعات حسب الفترة', 'reports-sales-month.png');

    await page.getByLabel('الفترة', { exact: true }).selectOption('custom');
    await page.getByLabel('من', { exact: true }).fill('2026-12-10');
    await page.getByLabel('إلى', { exact: true }).fill('2026-12-01');
    await expect(page.getByText('اختر تاريخي البداية والنهاية، والبداية قبل النهاية.').first()).toBeVisible();
    await page.getByLabel('إلى', { exact: true }).fill('2026-12-14');
    await expect(page.getByText('من 10 كانون الأول 2026 إلى 14 كانون الأول 2026')).toBeVisible();
    await page.getByRole('button', { name: 'يومي' }).click();
    await shot(page, 'المبيعات حسب الفترة', 'reports-sales-custom.png');
    expect(consoleErrors).toEqual([]);
  });

  test('sellers, customers, categories and top products', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/reports/sellers');
    await shot(page, 'المبيعات حسب العامل', 'reports-sellers.png');
    await tabs(page).getByRole('link', { name: 'الزبائن' }).click();
    await shot(page, 'أكثر الزبائن شراءً', 'reports-customers.png');
    await tabs(page).getByRole('link', { name: 'الفئات' }).click();
    await shot(page, 'المبيعات حسب الفئة الرئيسية', 'reports-categories.png');
    await tabs(page).getByRole('link', { name: 'المنتجات' }).click();
    await expect(page.getByRole('table', { name: 'المنتجات الأكثر مبيعاً' })).toBeVisible();
    await page.getByRole('button', { name: 'حسب الربح' }).click();
    await shot(page, 'المنتجات الأكثر ربحاً', 'reports-products-profit.png');
    expect(consoleErrors).toEqual([]);
  });

  test('inventory at cost and open debts', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/reports/inventory');
    await shot(page, 'ملخص المخزون', 'reports-inventory.png');
    await tabs(page).getByRole('link', { name: 'الديون' }).click();
    await shot(page, 'فواتير عليها دين', 'reports-debts.png');
    expect(consoleErrors).toEqual([]);
  });

  test('print view hides the sidebar, tabs and filters', async ({ page }) => {
    await signIn(page);
    await page.goto('/reports/sellers');
    await expect(page.getByRole('table', { name: 'المبيعات حسب العامل' })).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'القائمة الرئيسية' })).toBeHidden();
    await expect(tabs(page)).toBeHidden();
    await expect(page.getByLabel('الفترة', { exact: true })).toBeHidden();
    await expect(page.getByText(/^طُبع في /)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('reports-print.png', { fullPage: true });
  });
});
