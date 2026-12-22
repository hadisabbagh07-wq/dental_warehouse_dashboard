import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

test.describe('users (Phase 7)', () => {
  test('users list: your own account can’t be deactivated', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/users');
    await expect(page.getByRole('table', { name: 'المستخدمون' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('users-list.png', { fullPage: true });
    await page.getByRole('button', { name: 'إيقاف حساب المدير العام' }).focus();
    await expect(page.getByRole('tooltip', { name: 'لا يمكنك إيقاف حسابك' })).toBeVisible();
    await expect(page).toHaveScreenshot('users-self-blocked.png');
    expect(consoleErrors).toEqual([]);
  });

  test('new user: errors, then a worker is added', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/users');
    await page.getByRole('button', { name: 'إضافة مستخدم' }).click();
    const dialog = page.getByRole('dialog', { name: 'مستخدم جديد' });
    await dialog.getByRole('button', { name: 'حفظ المستخدم' }).click();
    await expect(dialog.getByText('اكتب الاسم.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('users-new-errors.png');
    await dialog.getByLabel('الاسم').fill('باسل');
    await dialog.getByLabel('البريد الإلكتروني').fill('worker3@example.com');
    await dialog.getByLabel('الهاتف (اختياري)').fill('0933000009');
    await dialog.getByLabel('كلمة المرور', { exact: true }).fill('secret-123');
    await dialog.getByRole('button', { name: 'حفظ المستخدم' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('rowheader', { name: 'باسل' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('deactivate a worker, and the password dialog', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/users');
    await page.getByRole('button', { name: 'إيقاف حساب لين (وركر)' }).click();
    const dialog = page.getByRole('dialog', { name: 'إيقاف حساب لين (وركر)؟' });
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('users-deactivate-dialog.png');
    await dialog.getByRole('button', { name: 'إيقاف حساب لين (وركر)' }).click();
    await expect(dialog).toBeHidden();
    const row = page.getByRole('row').filter({ hasText: 'لين (وركر)' });
    await expect(row).toContainText('موقوف');
    await page.getByRole('button', { name: 'تغيير كلمة مرور سامر (وركر)' }).click();
    const password = page.getByRole('dialog', { name: 'تغيير كلمة مرور سامر (وركر)' });
    await password.getByLabel('كلمة المرور الجديدة').fill('new-secret-1');
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('users-password-dialog.png');
    await password.getByRole('button', { name: 'تغيير كلمة المرور' }).click();
    await expect(password).toBeHidden();
    await settle(page);
    await expect(page).toHaveScreenshot('users-after-deactivate.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });
});
