import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function openCategories(page: Page) {
  await signIn(page);
  await page.goto('/categories');
  await expect(page.getByRole('region', { name: 'أسنان' })).toBeVisible();
  await waitForFonts(page);
  await page.mouse.move(0, 0);
}

test.describe('categories (Phase 3)', () => {
  test('main categories with their price names and subcategories', async ({ page, consoleErrors }) => {
    await openCategories(page);
    await expect(page.getByRole('region')).toHaveCount(6);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('categories.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('edit a main category', async ({ page, consoleErrors }) => {
    await openCategories(page);
    await page.getByRole('region', { name: 'أسنان' }).getByRole('button', { name: 'تعديل الفئة' }).click();
    const dialog = page.getByRole('dialog', { name: 'تعديل فئة «أسنان»' });
    await expect(dialog).toBeVisible();
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('category-edit-main.png');
    await dialog.getByLabel('الوصف (اختياري)').fill('مواد وأدوات طب الأسنان');
    await dialog.getByRole('button', { name: 'حفظ الفئة' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('مواد وأدوات طب الأسنان')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('add a main category with its two price names (v14), then delete it while empty', async ({
    page,
    consoleErrors,
  }) => {
    await openCategories(page);
    await page.getByRole('button', { name: 'إضافة فئة رئيسية' }).click();
    const dialog = page.getByRole('dialog', { name: 'فئة رئيسية جديدة' });
    await dialog.getByRole('button', { name: 'إضافة الفئة الرئيسية' }).click();
    await expect(dialog.getByText('اكتب اسم السعر الثاني، مثل عموم.')).toBeVisible();
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('category-new-main-errors.png');
    await dialog.getByLabel('اسم الفئة').fill('تجميل');
    await dialog.getByLabel('اسم السعر الأول').fill('صالون');
    await dialog.getByLabel('اسم السعر الثاني').fill('عموم');
    await dialog.getByRole('button', { name: 'إضافة الفئة الرئيسية' }).click();
    const created = page.getByRole('region', { name: 'تجميل' });
    await expect(created).toContainText('صالون');
    await created.getByRole('button', { name: 'حذف فئة تجميل' }).click();
    const confirm = page.getByRole('dialog', { name: 'حذف «تجميل»؟' });
    await expect(confirm).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('category-delete-main.png');
    await confirm.getByRole('button', { name: 'حذف تجميل' }).click();
    await expect(created).toBeHidden();
    expect(consoleErrors).toEqual([]);
  });

  test('add a subcategory (with a missing name first)', async ({ page, consoleErrors }) => {
    await openCategories(page);
    const braces = page.getByRole('region', { name: 'مشدات' });
    await braces.getByRole('button', { name: 'إضافة فئة فرعية' }).click();
    const dialog = page.getByRole('dialog', { name: 'فئة فرعية جديدة في «مشدات»' });
    await dialog.getByRole('button', { name: 'إضافة الفئة الفرعية' }).click();
    await expect(dialog.getByText('أدخل اسم الفئة.')).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot('category-add-sub-error.png');
    await dialog.getByLabel('اسم الفئة').fill('مشدات الركبة');
    await dialog.getByRole('button', { name: 'إضافة الفئة الفرعية' }).click();
    await expect(braces.getByRole('rowheader', { name: 'مشدات الركبة' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('a subcategory with products cannot be deleted: the icon is disabled with the reason', async ({
    page,
  }) => {
    await openCategories(page);
    const remove = page.getByRole('button', { name: 'حذف حشوات' });
    await expect(remove).toHaveAttribute('aria-disabled', 'true');
    await remove.focus();
    await expect(page.getByRole('tooltip', { name: 'انقل منتجاتها أولاً' })).toBeVisible();
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('category-delete-blocked.png');
    await remove.click({ force: true });
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
