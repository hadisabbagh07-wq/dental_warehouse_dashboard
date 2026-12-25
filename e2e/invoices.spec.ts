import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('invoices (Phase 5)', () => {
  test('invoices list with filters', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.getByRole('link', { name: 'الفواتير' }).click();
    await expect(page.getByRole('table', { name: 'فواتير البيع' })).toBeVisible();
    await expect(page.getByLabel('البائع')).toContainText('لين (وركر)');
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoices-list.png', { fullPage: true });
    await page.getByLabel('حالة الدفع').selectOption({ label: 'غير مدفوعة (دين)' });
    await expect(page).toHaveURL(/payment=unpaid/);
    await expect(page.getByText('صفحة 1 من 1 · 9 نتيجة')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('invoice details: price names, real vs selling price, totals', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/invoices?seller=4');
    await page.getByRole('link', { name: 'INV-202612-00009' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'INV-202612-00009' })).toBeVisible();
    await expect(page.getByText('لا توجد مرتجعات على هذه الفاتورة.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoice-details.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('replaced invoice: returns history and the replacement link', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/invoices/6');
    await expect(page.getByText('RET-202612-00001')).toBeVisible();
    await expect(page.getByText('انتقل الرصيد إلى الفاتورة')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoice-replaced.png', { fullPage: true });
    await page.getByRole('link', { name: 'INV-202612-00007' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'INV-202612-00007' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('cancelled invoice: reason, who and when at the top, and "سجل العمليات" (v14)', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/invoices/8');
    await expect(page.getByRole('alert')).toContainText('سبب الإلغاء: انعملت مرتين بالغلط');
    await expect(page.getByRole('heading', { name: 'سجل العمليات' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoice-cancelled.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('cancel refused while paid: server message, then void the payment', async ({ page }) => {
    await signIn(page);
    await page.goto('/invoices/2');
    await page.getByRole('button', { name: 'إلغاء الفاتورة' }).click();
    const dialog = page.getByRole('dialog', { name: 'إلغاء الفاتورة INV-202611-00002؟' });
    await dialog.getByLabel('السبب').fill('خطأ بالبيع');
    await dialog.getByRole('button', { name: 'إلغاء INV-202611-00002' }).click();
    // v14's own message for invoice_has_payments.
    await expect(
      dialog.getByText('على الفاتورة دفعات مسجّلة. أبطِل الدفعات أولاً (سوبر أدمن) ثم ألغِ الفاتورة.'),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'إلغاء الدفعة' }).click();
    await expect(dialog.getByRole('button', { name: 'إلغاء الدفعة الآن' })).toBeVisible();
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoice-cancel-refused.png');
    await dialog.getByRole('button', { name: 'إلغاء الدفعة الآن' }).click();
    await expect(dialog.getByText('أُلغيت الدفعات. يمكنك الآن إلغاء الفاتورة.')).toBeVisible();
    await dialog.getByRole('button', { name: 'إلغاء INV-202611-00002' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('ملغاة', { exact: true }).first()).toBeVisible();
  });

  test('payment status: a walk-in invoice cannot become a debt', async ({ page }) => {
    await signIn(page);
    await page.goto('/invoices/4');
    await page.getByRole('button', { name: 'تغيير حالة الدفع' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('لا يمكن تحويل فاتورة بلا زبون إلى دين.')).toBeVisible();
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoice-payment-walk-in.png');
  });

  test('edit prices on a final invoice', async ({ page }) => {
    await signIn(page);
    await page.goto('/invoices/12');
    await page.getByRole('button', { name: 'تعديل الأسعار' }).click();
    const dialog = page.getByRole('dialog', { name: 'أسعار البيع في INV-202612-00012' });
    await dialog.getByLabel('سعر حشوة مؤقتة لون A1').fill('5.75');
    await dialog.getByLabel('السبب').fill('خصم للزبون');
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('invoice-prices.png');
    await dialog.getByRole('button', { name: 'حفظ الأسعار' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('table', { name: 'الأصناف' })).toContainText('$17.25');
  });
});
