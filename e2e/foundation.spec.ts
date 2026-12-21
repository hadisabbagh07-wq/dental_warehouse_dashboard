import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

test.describe('foundation (Phase 0a)', () => {
  test('page is Arabic, right-to-left and uses the self-hosted font', async ({ page, consoleErrors }) => {
    const fontRequests: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'font') fontRequests.push(request.url());
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const faces = await page.evaluate(async () => {
      const loaded = await document.fonts.load('600 16px "IBM Plex Sans Arabic"', 'مستودع الأسنان');
      return loaded.map((face) => face.family);
    });
    expect(faces).toContain('IBM Plex Sans Arabic');
    expect(fontRequests.length).toBeGreaterThan(0);
    for (const url of fontRequests) expect(url.startsWith('http://localhost:4173/assets/')).toBe(true);
    expect(consoleErrors).toEqual([]);
  });

  test('placeholder home page', async ({ page, consoleErrors }) => {
    await signIn(page);
    await expect(page.getByText('هذه الصفحة قيد الإنشاء')).toBeVisible();
    await waitForFonts(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('home.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('component gallery', async ({ page, consoleErrors }) => {
    await page.goto('/gallery');
    await expect(page.getByRole('heading', { name: 'معرض المكونات' })).toBeVisible();
    await waitForFonts(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('gallery.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('keyboard focus is visible on buttons', async ({ page }) => {
    await page.goto('/gallery');
    await page.getByRole('button', { name: 'منتج جديد' }).focus();
    const outline = await page.evaluate(() =>
      document.activeElement ? getComputedStyle(document.activeElement).outlineStyle : 'none',
    );
    expect(outline).toBe('solid');
  });
});
