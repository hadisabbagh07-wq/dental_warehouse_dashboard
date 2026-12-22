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
  test('invoices with debt: pay part in SYP, then the rest with كامل المتبقي', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/debts/invoices');
    await expect(page.getByRole('table', { name: 'فواتير عليها دين' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('debts-invoices.png', { fullPage: true });
    const pay = page.getByRole('button', { name: 'تسجيل دفعة على INV-202612-00009' });
    await pay.click();
    const dialog = page.getByRole('dialog', { name: 'تسجيل دفعة على INV-202612-00009' });
    await dialog.getByRole('button', { name: 'ليرة' }).click();
    const amount = dialog.getByLabel('المبلغ المدفوع (ليرة)');
    await expect(amount).toHaveValue('2899000');
    await amount.fill('1000000');
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('debts-pay-dialog.png');
    const confirm = dialog.getByRole('button', { name: 'تسجيل الدفعة على INV-202612-00009' });
    await confirm.click();
    await expect(dialog).toBeHidden();
    // Still a debt: the server's new remaining and "مدفوعة جزئياً".
    const row = page.getByRole('row').filter({ hasText: 'INV-202612-00009' });
    await expect(row).toContainText('$146.08');
    await expect(row).toContainText('مدفوعة جزئياً');
    await expect(page.getByText('صفحة 1 من 1 · 8 نتيجة')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('debts-after-partial.png', { fullPage: true });
    await pay.click();
    await expect(dialog.getByLabel('المبلغ المدفوع (دولار)')).toHaveValue('146.08');
    await dialog.getByLabel('المبلغ المدفوع (دولار)').fill('5');
    await dialog.getByRole('button', { name: 'كامل المتبقي' }).click();
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('صفحة 1 من 1 · 7 نتيجة')).toBeVisible();
    await expect(page.getByRole('region', { name: 'ملخص الديون' })).toContainText('$686.00');
    expect(consoleErrors).toEqual([]);
  });

  // No consoleErrors check: the refused request (422) is logged by the browser on purpose.
  test('a payment above the remaining shows the server’s message', async ({ page }) => {
    await signIn(page);
    await page.goto('/debts/invoices');
    await page.getByRole('button', { name: 'تسجيل دفعة على INV-202612-00009' }).click();
    const dialog = page.getByRole('dialog', { name: 'تسجيل دفعة على INV-202612-00009' });
    await dialog.getByLabel('المبلغ المدفوع (دولار)').fill('300');
    await dialog.getByRole('button', { name: 'تسجيل الدفعة على INV-202612-00009' }).click();
    await expect(
      dialog.getByText('المبلغ أكبر من المتبقي على الفاتورة (223 $ = 2,899,000 ل.س).'),
    ).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('debts-pay-too-much.png');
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
