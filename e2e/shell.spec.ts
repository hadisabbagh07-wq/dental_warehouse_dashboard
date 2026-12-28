import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

const NAV_ORDER = [
  'نظرة عامة',
  'المنتجات والأسعار',
  'الفئات',
  'المخزون والمشتريات',
  'الفواتير',
  'الزبائن',
  'الديون',
  'التقارير',
  'المستخدمون',
  // Proposed v15 units (fake-only, hidden on the real API until v15): Settings → الوحدات.
  'الإعدادات',
];

test.describe('layout shell (Phase 0c)', () => {
  test('overview inside the shell', async ({ page, consoleErrors }) => {
    await signIn(page);
    const nav = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
    await expect(nav.getByRole('link')).toHaveText(NAV_ORDER.map((label) => new RegExp(label)));
    await expect(nav.getByRole('link', { name: 'نظرة عامة' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'الديون 3 فاتورة متأخرة' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'نظرة عامة' })).toBeVisible();
    await expect(page).toHaveTitle('نظرة عامة · ساحلي');
    await expectNoA11yViolations(page);
    // The overview's pixels are checked by overview.spec.ts (overview.png) since Phase 1a.
    expect(consoleErrors).toEqual([]);
  });

  test('another page is active after navigating', async ({ page, consoleErrors }) => {
    await signIn(page);
    // The sidebar link (the overview also links to /debts from its debts card).
    await page
      .getByRole('navigation')
      .getByRole('link', { name: /الديون/ })
      .click();
    await expect(page).toHaveURL(/\/debts$/);
    await expect(page.getByRole('heading', { level: 1, name: 'الديون' })).toBeVisible();
    await waitForFonts(page);
    await page.mouse.move(0, 0);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('shell-debts-active.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('not-found page', async ({ page }) => {
    await signIn(page);
    await page.goto('/no-such-page');
    await expect(page.getByRole('heading', { level: 1, name: 'الصفحة غير موجودة' })).toBeVisible();
    await page.getByRole('button', { name: 'الذهاب إلى نظرة عامة' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('keyboard: skip link, then the sidebar links in order', async ({ page }) => {
    await signIn(page);
    // A fresh load starts keyboard focus at the top of the document. Right after the login
    // form the browser keeps its focus starting point where the submit button was.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'نظرة عامة' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'الانتقال إلى المحتوى' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'نظرة عامة' })).toBeFocused();
  });

  test('logout ends the session and returns to /login', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });
});
