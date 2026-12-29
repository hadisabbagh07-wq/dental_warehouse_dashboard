import type { Page } from '@playwright/test';
import { expect, expectNoA11yViolations, signIn, test, waitForFonts } from './fixtures';

async function settle(page: Page) {
  await waitForFonts(page);
  await page.mouse.move(0, 0);
  // The form scrolls to the first error; full-page shots start from the top.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

async function openProducts(page: Page, query = '') {
  await signIn(page);
  await page.goto(`/products${query}`);
  await expect(page.getByRole('table', { name: 'المنتجات' })).toBeVisible();
  await settle(page);
}

test.describe('products & prices (Phase 2)', () => {
  test('products list', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await expect(page.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeVisible();
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('products-list.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('a price the server does not know shows "غير محدد" (v14)', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await page.getByRole('link', { name: 'شرائح مجهرية زجاجية' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'شرائح مجهرية زجاجية' })).toBeVisible();
    await expect(page.getByText('غير محدد')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-details-unknown-price.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('filters: main category, subcategory and low stock', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await page.getByLabel('الفئة الرئيسية').selectOption({ label: 'أسنان' });
    await page.getByLabel('مخزون منخفض').check();
    await expect(page.getByText('صفحة 1 من 1 · 4 نتيجة')).toBeVisible();
    await expect(page).toHaveURL(/\/products\?key=dental&low=1$/);
    await settle(page);
    await expect(page).toHaveScreenshot('products-filtered.png', { fullPage: true });
    await page.getByLabel('الحالة').selectOption({ label: 'غير نشط' });
    await expect(page.getByText('لا توجد منتجات تطابق البحث')).toBeVisible();
    await page.getByRole('button', { name: 'مسح عوامل التصفية' }).click();
    await expect(page.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('product page', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await page.getByRole('link', { name: 'جهاز قياس ضغط رقمي', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'جهاز قياس ضغط رقمي' })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-details.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('deactivate, then activate again', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/products/15');
    await page.getByRole('button', { name: 'إيقاف المنتج' }).click();
    await expect(page.getByRole('button', { name: 'تفعيل المنتج' })).toBeVisible();
    await expect(page.getByText('غير نشط', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'تفعيل المنتج' }).click();
    await expect(page.getByRole('button', { name: 'إيقاف المنتج' })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('delete confirmation names the product', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/products/17');
    await page.getByRole('button', { name: 'حذف المنتج' }).click();
    const dialog = page.getByRole('dialog', { name: 'حذف «مقياس حرارة رقمي»؟' });
    await expect(dialog).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(dialog).toHaveScreenshot('product-delete-dialog.png');
    await dialog.getByRole('button', { name: 'حذف مقياس حرارة رقمي' }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByText('صفحة 1 من 2 · 17 نتيجة')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('new product: names follow the category, errors, then save', async ({ page, consoleErrors }) => {
    await openProducts(page);
    await page.getByRole('link', { name: 'إضافة منتج' }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'منتج جديد' })).toBeVisible();
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await expect(page.getByText('أدخل اسم المنتج.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-new-errors.png', { fullPage: true });

    await page.getByLabel('اسم المنتج').fill('شريط قياس السكر');
    await page.getByLabel('الشركة المصنعة').fill('أكيو');
    await page.getByLabel('الفئة الرئيسية').selectOption({ label: 'مخابر' });
    await page.getByLabel('طبيب ($)').fill('12.50');
    await page.getByLabel('عموم ($)').fill('14.75');
    await page.getByLabel('سعر التكلفة ($)').fill('9.10');
    await page.getByLabel('صور المنتج (اختياري)').setInputFiles({
      name: 'strip.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(page.getByText('strip.png')).toBeVisible();
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'شريط قياس السكر' })).toBeVisible();
    await expect(page.getByText('تمت الإضافة بنجاح.')).toBeVisible();
    await expect(page.getByText('طبيب', { exact: true }).first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('edit product form', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/products/13/edit');
    await expect(page.getByLabel('طبيب ($)')).toHaveValue('9.00');
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-edit.png', { fullPage: true });
    await page.getByLabel('طبيب ($)').fill('9.25');
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await expect(page.getByText('تم التعديل بنجاح.')).toBeVisible();
    await expect(page.getByText('$9.25')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('max discount: lowest selling price from the server on the product page (v14)', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/products/13/edit');
    await page.getByLabel('أقصى خصم على سعر طبيب (%)').fill('10');
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await expect(page.getByText('أقصى خصم 10%')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-details-min-price.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });

  test('product photos: add three, the first is the main photo (v14)', async ({ page, consoleErrors }) => {
    const png = (name: string, base64: string) => ({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from(base64, 'base64'),
    });
    await signIn(page);
    await page.goto('/products/13');
    await expect(page.getByText('لا توجد صور بعد', { exact: false })).toBeVisible();
    await page
      .getByLabel('إضافة صور')
      .setInputFiles([
        png(
          'blue.png',
          'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR4nGOo3fEfjhiI4wAAjMEjQRndEckAAAAASUVORK5CYII=',
        ),
        png(
          'green.png',
          'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR4nGO4/+0VHDEQxwEAdiAr8eJ0U3AAAAAASUVORK5CYII=',
        ),
        png(
          'orange.png',
          'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEUlEQVR4nGP4//oaHDEQxwEAewAsAXBurtIAAAAASUVORK5CYII=',
        ),
      ]);
    await expect(page.getByText('3 من 6')).toBeVisible();
    await expect(page.getByText('تم التعديل بنجاح.')).toBeVisible();
    await page
      .getByRole('button', { name: 'إغلاق' })
      .first()
      .click()
      .catch(() => undefined);
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(
      page.getByRole('heading', { name: 'صور المنتج' }).locator('xpath=ancestor::section[1]'),
    ).toHaveScreenshot('product-photos.png');
    await page.getByRole('button', { name: 'حذف الصورة 2' }).click();
    await expect(page.getByRole('dialog', { name: 'حذف الصورة 2؟' })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('product-photo-remove.png');
    expect(consoleErrors).toEqual([]);
  });

  test('select products and move them to another category (v14)', async ({ page, consoleErrors }) => {
    await signIn(page);
    await page.goto('/products');
    await page.getByRole('checkbox', { name: 'اختيار كومبوزيت ضوئي فيلتك Z350' }).check();
    await page.getByRole('checkbox', { name: 'اختيار باراسيتامول 500 ملغ' }).check();
    await expect(page.getByRole('region', { name: 'اخترت 2 منتج' })).toBeVisible();
    await page.getByRole('button', { name: 'نقل إلى فئة' }).click();
    const dialog = page.getByRole('dialog', { name: 'نقل 2 منتج إلى فئة' });
    await dialog.getByLabel('الفئة الرئيسية').selectOption({ label: 'مخابر' });
    await dialog.getByLabel('الفئة الفرعية (اختياري)').selectOption({ label: 'أنابيب وعينات' });
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('products-bulk-move.png');
    await dialog.getByRole('button', { name: 'نقل 2 منتج' }).click();
    await expect(page.getByText('نُقل 2 منتج إلى «أنابيب وعينات».', { exact: false })).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test('recognition texts: up to 5 lines, and the warning about a text in use', async ({
    page,
    consoleErrors,
  }) => {
    await signIn(page);
    await page.goto('/products/13/edit');
    const lines = ['Omron M2', 'HEM-7143-E', 'REF 6020A2', '4015672113107', 'Intellisense'];
    for (const [index, text] of lines.entries()) {
      if (index > 0) await page.getByRole('button', { name: 'إضافة سطر' }).click();
      await page.getByLabel(`نص التعرّف ${String(index + 1)}`).fill(text);
    }
    await expect(page.getByText('5 نصوص على الأكثر.')).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-recognition-texts.png', { fullPage: true });
    await page.getByRole('button', { name: 'حفظ المنتج' }).click();
    await expect(page.getByText('النص «REF 6020A2» مستخدم أيضاً', { exact: false })).toBeVisible();
    await settle(page);
    await expectNoA11yViolations(page);
    await expect(page).toHaveScreenshot('product-recognition-warning.png', { fullPage: true });
    expect(consoleErrors).toEqual([]);
  });
});
