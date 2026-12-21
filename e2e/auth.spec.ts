import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, SUPER_ADMIN, signIn, test, waitForFonts } from './fixtures';

const EMAIL = 'البريد الإلكتروني';
const PASSWORD = 'كلمة المرور';
const SUBMIT = 'تسجيل الدخول';

async function openLogin(page: Page) {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: SUBMIT })).toBeVisible();
  await waitForFonts(page);
}

async function submit(page: Page, email: string, password: string) {
  await page.getByLabel(EMAIL).fill(email);
  await page.getByLabel(PASSWORD, { exact: true }).fill(password);
  await page.getByRole('button', { name: SUBMIT }).click();
}

/** Screens for review: each is checked with axe and compared with its committed snapshot. */
async function expectScreen(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await expectNoA11yViolations(page);
  await expect(page).toHaveScreenshot(name, { fullPage: true });
}

test.describe('login (Phase 0b)', () => {
  test('empty form', async ({ page, consoleErrors }) => {
    await openLogin(page);
    await expectScreen(page, 'login-empty.png');
    expect(consoleErrors).toEqual([]);
  });

  test('field errors', async ({ page, consoleErrors }) => {
    await openLogin(page);
    await page.getByLabel(EMAIL).fill('superadmin@');
    await page.getByRole('button', { name: SUBMIT }).click();
    await expect(page.getByText('أدخل كلمة المرور.')).toBeVisible();
    await expect(page.getByLabel(EMAIL)).toBeFocused();
    await expectScreen(page, 'login-field-errors.png');
    expect(consoleErrors).toEqual([]);
  });

  test('wrong password', async ({ page }) => {
    await openLogin(page);
    await submit(page, SUPER_ADMIN.email, 'wrong-password');
    await expect(page.getByRole('alert')).toContainText('بيانات الدخول غير صحيحة.');
    await expect(page).toHaveURL(/\/login$/);
    await expectScreen(page, 'login-wrong-password.png');
  });

  test('too many attempts', async ({ page }) => {
    await openLogin(page);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await submit(page, SUPER_ADMIN.email, 'wrong-password');
      await expect(page.getByRole('alert')).toContainText('بيانات الدخول غير صحيحة.');
    }
    await submit(page, SUPER_ADMIN.email, SUPER_ADMIN.password);
    await expect(page.getByRole('alert')).toContainText('طلبات كثيرة جداً');
    await expectScreen(page, 'login-too-many-attempts.png');
  });

  test('non-super-admin', async ({ page }) => {
    const logouts: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('/auth/logout')) logouts.push(request.headers().authorization ?? '');
    });
    await openLogin(page);
    await submit(page, 'field@example.com', 'password');
    await expect(page.getByRole('alert')).toContainText('هذه اللوحة مخصصة للمدير العام فقط');
    expect(logouts).toHaveLength(1);
    expect(logouts[0]).toMatch(/^Bearer /);
    expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
    await expectScreen(page, 'login-not-super-admin.png');
  });

  test('loading', async ({ page }) => {
    await openLogin(page);
    await submit(page, 'slow@example.com', 'password');
    await expect(page.getByRole('button', { name: SUBMIT })).toBeDisabled();
    await expectScreen(page, 'login-loading.png');
  });
});

test.describe('session (Phase 0b)', () => {
  test('a visitor without a session is sent to /login', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('the token lives in sessionStorage only and survives a reload', async ({ page, consoleErrors }) => {
    await signIn(page);
    await expect(page.getByRole('heading', { level: 1, name: 'نظرة عامة' })).toBeVisible();
    const stored = await page.evaluate(() => ({
      session: Object.keys(window.sessionStorage),
      // eslint-disable-next-line no-restricted-properties -- asserts that nothing is ever stored there
      local: window.localStorage.length,
    }));
    expect(stored).toEqual({ session: ['dw.session'], local: 0 });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'نظرة عامة' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(consoleErrors).toEqual([]);
  });

  test('an invalid stored token leads to /login with the expired notice', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => {
      window.sessionStorage.setItem('dw.session', 'not-a-real-token');
    });
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('alert')).toContainText('انتهت الجلسة');
    expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
  });

  test('a stored worker session is logged out with the super-admin-only message', async ({ page }) => {
    await page.goto('/login');
    await page.evaluate(() => {
      window.sessionStorage.setItem('dw.session', 'fake|3|e2e');
    });
    await page.goto('/');
    await expect(page.getByRole('alert')).toContainText('هذه اللوحة مخصصة للمدير العام فقط');
    expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
  });

  test('the offline banner shows when the connection drops', async ({ page, context }) => {
    await openLogin(page);
    await context.setOffline(true);
    await expect(page.getByText('لا يوجد اتصال بالإنترنت')).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText('لا يوجد اتصال بالإنترنت')).toBeHidden();
  });
});
