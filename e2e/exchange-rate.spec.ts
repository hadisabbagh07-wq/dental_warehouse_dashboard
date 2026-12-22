import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('exchange rate (Phase 8)', () => {
  test('rate page from the overview card, then change the rate', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.getByRole('link', { name: 'السجل الكامل' }).click();
    await expect(page).toHaveURL(/\/exchange-rates$/);
    await expect(page.getByRole('heading', { level: 1, name: 'سعر الصرف' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'تغييرات سعر الدولار، الأحدث أولاً' })).toBeVisible();
    await expect(page.getByTestId('rate-page-chart')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('rate-page.png', { fullPage: true });

    await page.getByRole('button', { name: 'تعديل السعر' }).click();
    const dialog = page.getByRole('dialog', { name: 'تعديل سعر الدولار' });
    await dialog.getByLabel('سعر الدولار الجديد (ل.س)').fill('13500');
    await dialog.getByRole('button', { name: 'مراجعة التغيير' }).click();
    await expect(dialog.getByRole('group', { name: 'من 13,000 إلى 13,500 ل.س' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('rate-confirm.png');
    await expect(dialog.getByRole('alert')).toBeHidden();
    // Typo guard: a missing zero is more than 10% away, so a warning shows (it never blocks).
    await dialog.getByRole('button', { name: 'تعديل الرقم' }).click();
    await dialog.getByLabel('سعر الدولار الجديد (ل.س)').fill('1350');
    await dialog.getByRole('button', { name: 'مراجعة التغيير' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'السعر الجديد أقل من الحالي بـ 89.62%. تأكد من الرقم.',
    );
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('rate-confirm-typo.png');
    await dialog.getByRole('button', { name: 'تعديل الرقم' }).click();
    await dialog.getByLabel('سعر الدولار الجديد (ل.س)').fill('13500');
    await dialog.getByRole('button', { name: 'مراجعة التغيير' }).click();
    await dialog.getByRole('button', { name: 'اعتماد السعر الجديد' }).click();
    await expect(dialog).toBeHidden();
    const first = page
      .getByRole('table', { name: 'تغييرات سعر الدولار، الأحدث أولاً' })
      .getByRole('row')
      .nth(1);
    await expect(first).toContainText('13,500');
    await expect(first).toContainText('الحالي');
    await settle(page);
    await expect(page).toHaveScreenshot('rate-page-after-change.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });
});
