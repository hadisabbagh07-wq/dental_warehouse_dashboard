import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('units of measure (proposed v15, fake-only)', () => {
  test('settings → الوحدات: list, a used unit can’t be deleted', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.getByRole('link', { name: 'الإعدادات' }).click();
    await expect(page.getByRole('table', { name: 'الوحدات' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('units-list.png', { fullPage: true });
    await page.getByRole('button', { name: 'حذف علبة' }).focus();
    await expect(page.getByRole('tooltip', { name: 'مستخدمة في منتجات: أوقفها بدل حذفها' })).toBeVisible();
    await expect(page).toHaveScreenshot('units-delete-blocked.png');
    expect(consoleErrors).toEqual([]);
  });

  // No console check here: the refused name is a real 422 answer, which the browser logs.
  test('new unit: a taken name is refused under the field', async ({ page }) => {
    await signIn(page);
    await page.goto('/settings/units');
    await page.getByRole('button', { name: 'إضافة وحدة' }).click();
    const dialog = page.getByRole('dialog', { name: 'وحدة جديدة' });
    await dialog.getByLabel('اسم الوحدة').fill('علبة');
    await dialog.getByRole('button', { name: 'إضافة الوحدة' }).click();
    await expect(dialog.getByText('اسم الوحدة مستخدم من قبل.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('units-new-taken.png');
    await dialog.getByLabel('اسم الوحدة').fill('كيس');
    await dialog.getByRole('button', { name: 'إضافة الوحدة' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /^كيس/ })).toBeVisible();
  });
});
