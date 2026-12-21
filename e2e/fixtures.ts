import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

/** Wed 16 Dec 2026, 10:00 Damascus: every page sees the same "now". */
export const FIXED_NOW = new Date('2026-12-16T07:00:00Z');

export const test = base.extend<{ fixedClock: undefined; consoleErrors: string[] }>({
  // Auto: every test sees the same "now", so dates and date-based fake data never drift.
  fixedClock: [
    async ({ page }, use) => {
      await page.clock.setFixedTime(FIXED_NOW);
      await use(undefined);
    },
    { auto: true },
  ],
  // Opt-in: tests that expect no failed request fail on any console error.
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await use(errors);
    expect(errors, 'console errors').toEqual([]);
  },
});

/** Waits for the self-hosted font so screenshots never catch a fallback font. */
export async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/** WCAG 2.1 AA checks with axe-core. */
export async function expectNoA11yViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

export { expect };

/** Fake super admin (src/fake/db/users.ts); the fake password is not a secret. */
export const SUPER_ADMIN = { email: 'superadmin@example.com', password: 'password' } as const;

/** Signs in through the real login form and waits for the gate to let the user in. */
export async function signIn(page: Page, user: { email: string; password: string } = SUPER_ADMIN) {
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill(user.email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await page.waitForURL((url) => url.pathname !== '/login');
}
