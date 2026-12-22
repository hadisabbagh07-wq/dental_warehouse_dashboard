import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('debts (Phase 6)', () => {
  test('invoices with debt, then record a payment in SYP', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/debts/invoices');
    await expect(page.getByRole('table', { name: 'فواتير عليها دين' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('debts-invoices.png', { fullPage: true });
    await page.getByRole('button', { name: 'تسجيل دفعة على INV-202612-00009' }).click();
    const dialog = page.getByRole('dialog', { name: 'تسجيل دفعة على INV-202612-00009' });
    await dialog.getByRole('button', { name: 'ليرة' }).click();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('debts-pay-dialog.png');
    await dialog.getByRole('button', { name: 'تسجيل الدفعة على INV-202612-00009' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('صفحة 1 من 1 · 7 نتيجة')).toBeVisible();
    await expect(page.getByRole('region', { name: 'ملخص الديون' })).toContainText('$686.00');
    expect(consoleErrors).toEqual([]);
  });

  test('payments: void one with a reason', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/debts/payments');
    await expect(page.getByRole('table', { name: 'الدفعات، الأحدث أولاً' })).toBeVisible();
    await page.getByRole('button', { name: 'إلغاء الدفعة رقم 7' }).click();
    const dialog = page.getByRole('dialog', { name: 'إلغاء الدفعة رقم 7؟' });
    await dialog.getByRole('button', { name: 'إلغاء الدفعة رقم 7' }).click();
    await expect(dialog.getByText('اكتب سبب الإلغاء.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('debts-void-dialog.png');
    await dialog.getByLabel('سبب الإلغاء').fill('سُجّلت بالخطأ');
    await dialog.getByRole('button', { name: 'إلغاء الدفعة رقم 7' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('السبب: سُجّلت بالخطأ')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('debts-payments.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });
});
