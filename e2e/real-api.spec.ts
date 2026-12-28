import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

/**
 * The fake API made to behave like the real one today (every fake-only feature off,
 * src/app/capabilities.ts): what Saleh sees against the live server.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem('dw:simulate-real-api', '1');
  });
});

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

async function shot(page: Page, name: string) {
  await settle(page);
  await expectNoA11yViolations(page);
  await expect(page).toHaveScreenshot(name, { fullPage: true });
}

test.describe('real API today: fake-only features are hidden or say "غير متاح بعد من الخادم"', () => {
  test('overview', async ({ page, consoleErrors }) => {
    await signIn(page);
    // v14 (PR I): stagnant products and the day / week / month switch are real.
    await expect(page.getByRole('list', { name: 'منتجات راكدة' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'الفترة' })).toBeVisible();
    // v14: worker share and price edits are real; v15 (28 Dec): debt age bar and 30-day change.
    await expect(page.getByRole('columnheader', { name: 'من مبيعات الشهر' })).toHaveCount(1);
    await expect(page.getByRole('columnheader', { name: 'تعديلات السعر' })).toHaveCount(1);
    await expect(page.getByText('لحد 30 يوم')).toHaveCount(1);
    await expect(page.getByText(/خلال 30 يوماً/)).toHaveCount(1);
    await shot(page, 'real-overview.png');
    expect(consoleErrors).toEqual([]);
  });

  test('product edit: photos are real since v14 and live on the product page', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/products/1/edit');
    await expect(page.getByRole('link', { name: 'إدارة الصور' })).toHaveAttribute('href', '/products/1');
    await shot(page, 'real-product-edit.png');
    expect(consoleErrors).toEqual([]);
  });

  test('lists without the fake-only filters, columns and actions', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/products');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByLabel('الحالة', { exact: true })).toHaveCount(0);
    await page.goto('/invoices');
    await expect(page.getByRole('table')).toBeVisible();
    // v14: date range and payment status are real now.
    await expect(page.getByLabel('من تاريخ')).toHaveCount(1);
    await expect(page.getByLabel('حالة الدفع')).toHaveCount(1);
    await shot(page, 'real-invoices.png');
    await page.goto('/customers');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'الدين' })).toHaveCount(0);
    await shot(page, 'real-customers.png');
    await page.goto('/users');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('button', { name: /^تغيير كلمة مرور/ })).toHaveCount(0);
    await shot(page, 'real-users.png');
    await page.goto('/debts');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByText('عمر الديون')).toHaveCount(1);
    await shot(page, 'real-debts.png');
    await page.goto('/invoices/12');
    await expect(page.getByRole('heading', { level: 1, name: 'INV-202612-00012' })).toBeVisible();
    await expect(page.getByRole('button', { name: /من الفاتورة$/ })).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });
});

test('server unreachable or blocked by CORS: a clear message at login', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill('unreachable@example.com');
  await page.getByLabel('كلمة المرور', { exact: true }).fill('password');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('تعذّر الاتصال بالخادم');
  await expect(alert).toContainText('CORS');
  await shot(page, 'real-login-unreachable.png');
});
