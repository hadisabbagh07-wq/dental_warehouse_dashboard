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

test.describe('product units (proposed v15, fake-only)', () => {
  test('product form: units with server-suggested prices; product page units table', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/products/2/edit');
    await expect(page.getByRole('group', { name: 'وحدة إضافية 1' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-units-form.png', { fullPage: true });
    await page.goto('/products/2');
    await expect(page.getByRole('table', { name: 'الوحدات' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-units-page.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('new product: the units section opens, and its errors show on the row', async ({ page }) => {
    await signIn(page);
    await page.goto('/products/new');
    await page.getByRole('button', { name: 'إضافة وحدات' }).click();
    await page.getByLabel('الوحدة الأساسية').selectOption({ label: 'قطعة' });
    await page.getByRole('button', { name: 'إضافة وحدة' }).click();
    const box = page.getByRole('group', { name: 'وحدة إضافية 1' });
    await box.getByLabel('الوحدة', { exact: true }).selectOption({ label: 'قطعة' });
    await box.getByLabel('كم قطعة فيها').fill('1');
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await expect(box.getByText('هذه الوحدة مختارة من قبل.')).toBeVisible();
    await box.scrollIntoViewIfNeeded();
    await waitForFonts(page);
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-units-errors.png');
  });
});
