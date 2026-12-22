import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('customers (Phase 6)', () => {
  test('customers list with type and debt', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.getByRole('navigation').getByRole('link', { name: 'الزبائن' }).click();
    await expect(page.getByRole('table', { name: 'الزبائن' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('customers-list.png', { fullPage: true });
    await page.getByLabel('الدين').selectOption({ label: 'بلا دين' });
    await expect(page).toHaveURL(/debt=without/);
    await expect(page.getByText('صفحة 1 من 1 · 1 نتيجة')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('customer account: balance, store credit, open invoices, payments', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/customers/101');
    await expect(page.getByRole('heading', { level: 1, name: 'د. ليلى حداد' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'الدفعات' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('customer-account.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('new customer form with errors', async ({ page }) => {
    await signIn(page);
    await page.goto('/customers');
    await page.getByRole('button', { name: 'إضافة زبون' }).click();
    const dialog = page.getByRole('dialog', { name: 'زبون جديد' });
    await dialog.getByLabel(/الهاتف/).fill('09xx');
    await dialog.getByRole('button', { name: 'حفظ الزبون' }).click();
    await expect(dialog.getByText('اكتب اسم الزبون.')).toBeVisible();
    await expect(dialog.getByText('اكتب الأرقام فقط (ويمكن أن يبدأ بـ +).')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('customer-new-errors.png');
  });

  test('delete refused: customer has invoices', async ({ page }) => {
    await signIn(page);
    await page.goto('/customers/103');
    await page.getByRole('button', { name: 'حذف الزبون' }).click();
    const dialog = page.getByRole('dialog', { name: 'حذف الزبون عيادة النور؟' });
    await dialog.getByRole('button', { name: 'حذف عيادة النور' }).click();
    await expect(dialog.getByText('لا يمكن حذف زبون له فواتير (2).')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('customer-delete-refused.png');
  });
});
