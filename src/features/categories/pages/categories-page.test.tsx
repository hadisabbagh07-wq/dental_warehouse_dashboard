import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { categoriesDb } from '@/fake/db/categories';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { categoriesCopy as copy } from '../copy';

/** Signs the fake super admin in and renders the app at `path`. */
function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

/** Records the JSON body of the next matching request (and lets the fake answer it). */
function captureBody(method: 'post' | 'put', path: string) {
  const seen: { body?: unknown } = {};
  server.use(
    http[method](path, async ({ request }) => {
      seen.body = await request.clone().json();
      return undefined;
    }),
  );
  return seen;
}

const HAS_PRODUCTS = 'لا يمكن حذف فئة فيها منتجات، انقل المنتجات لفئة ثانية أولاً.';

function addEmptySubcategory() {
  categoriesDb.add({
    id: 90,
    key: null,
    name: 'فئة فارغة',
    parent_id: 6,
    description: null,
    sort_order: 9,
    is_active: true,
    created_at: '2026-12-16T07:00:00+00:00',
  });
}

const card = async (name: string) => screen.findByRole('region', { name });

describe('CategoriesPage (Phase 3)', () => {
  it('shows the main categories with their price names, counts and subcategories', async () => {
    renderAsSuperAdmin('/categories');
    const dental = await card('أسنان');
    expect(screen.getAllByRole('region')).toHaveLength(6);
    expect(dental).toHaveTextContent('اسما السعرينطبيبطالب');
    expect(dental).toHaveTextContent('المنتجات: 7');
    const rows = within(within(dental).getByRole('table')).getAllByRole('row');
    expect(rows.map((row) => row.textContent.replace(copy.page.deleteBlocked, ''))).toEqual([
      'الفئة الفرعيةالمنتجاتالحالةإجراءات',
      'حشوات3نشطة',
      'سنابل1نشطة',
      'تخدير1نشطة',
      'مواد طبع1نشطة',
      'أجهزة1نشطة',
    ]);
    expect(await card('مخابر')).toHaveTextContent('طبيبعموم');
    // v14: a main category with subcategories or products cannot be deleted (disabled, with the reason).
    const remove = within(dental).getByRole('button', { name: copy.page.deleteMainLabel('أسنان') });
    expect(remove).toHaveAttribute('aria-disabled', 'true');
    expect(remove).toHaveAccessibleDescription(copy.page.deleteMainBlocked);
    expect(screen.getByRole('button', { name: copy.page.addMain })).toBeVisible();
  });

  it('edits a main category: name, description, sort, active and both price names (no parent_id)', async () => {
    const put = captureBody('put', '*/categories/:id');
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await user.click(within(await card('بشري')).getByRole('button', { name: copy.page.editMain }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.editMainTitle('بشري') });
    expect(within(dialog).getByLabelText(copy.form.firstLabel)).toHaveValue('طبيب');
    expect(within(dialog).getByLabelText(copy.form.secondLabel)).toHaveValue('عموم');
    expect(within(dialog).queryByLabelText(copy.form.parent)).toBeNull();
    const second = within(dialog).getByLabelText(copy.form.secondLabel);
    await user.clear(second);
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    expect(await within(dialog).findByText(copy.form.secondLabelRequired)).toBeVisible();
    await user.type(second, 'زبون');
    const name = within(dialog).getByLabelText(copy.form.name);
    await user.clear(name);
    await user.type(name, 'طب بشري');
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    expect(await card('طب بشري')).toBeVisible();
    expect(screen.getByText('تم التعديل بنجاح.')).toBeInTheDocument();
    expect(put.body).toEqual({
      name: 'طب بشري',
      description: 'مستلزمات وأدوية الطب البشري',
      sort_order: 1,
      is_active: true,
      first_price_label: 'طبيب',
      second_price_label: 'زبون',
    });
    expect(await card('طب بشري')).toHaveTextContent('اسما السعرينطبيبزبون');
  });

  it('adds a main category with both price names, which then name its prices', async () => {
    const post = captureBody('post', '*/categories');
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await card('بشري');
    await user.click(screen.getByRole('button', { name: copy.page.addMain }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newMainTitle });
    await user.click(within(dialog).getByRole('button', { name: copy.form.createMain }));
    expect(await within(dialog).findByText(copy.form.firstLabelRequired)).toBeVisible();
    expect(within(dialog).getByText(copy.form.secondLabelRequired)).toBeVisible();
    await user.type(within(dialog).getByLabelText(copy.form.name), 'تجميل');
    await user.type(within(dialog).getByLabelText(copy.form.firstLabel), 'صالون');
    await user.type(within(dialog).getByLabelText(copy.form.secondLabel), 'عموم');
    await user.click(within(dialog).getByRole('button', { name: copy.form.createMain }));
    const created = await card('تجميل');
    expect(created).toHaveTextContent('اسما السعرينصالونعموم');
    expect(post.body).toEqual({ name: 'تجميل', first_price_label: 'صالون', second_price_label: 'عموم' });
    // Empty: it may be deleted.
    await user.click(within(created).getByRole('button', { name: copy.page.deleteMainLabel('تجميل') }));
    const confirm = await screen.findByRole('dialog', { name: copy.remove.title('تجميل') });
    expect(confirm).toHaveTextContent(copy.remove.mainBody);
    await user.click(within(confirm).getByRole('button', { name: copy.remove.confirm('تجميل') }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'تجميل' })).toBeNull();
    });
  });

  it("shows the server's 403 when a main category may not be added", async () => {
    const message = 'إضافة فئة رئيسية أو تغيير أسماء أسعارها للسوبر أدمن بس.';
    server.use(http.post('*/categories', () => fail(403, 'forbidden', message)));
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await card('بشري');
    await user.click(screen.getByRole('button', { name: copy.page.addMain }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newMainTitle });
    await user.type(within(dialog).getByLabelText(copy.form.name), 'تجميل');
    await user.type(within(dialog).getByLabelText(copy.form.firstLabel), 'صالون');
    await user.type(within(dialog).getByLabelText(copy.form.secondLabel), 'عموم');
    await user.click(within(dialog).getByRole('button', { name: copy.form.createMain }));
    expect(await within(dialog).findByText(message)).toBeVisible();
  });

  it('adds a subcategory under its main category', async () => {
    const post = captureBody('post', '*/categories');
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await user.click(within(await card('مشدات')).getByRole('button', { name: copy.page.addSub }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.newSubTitle('مشدات') });
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(dialog).findByText(copy.form.nameRequired)).toBeVisible();
    await user.type(within(dialog).getByLabelText(copy.form.name), 'مشدات الركبة');
    await user.type(within(dialog).getByLabelText(/الترتيب/), '٢');
    await user.click(within(dialog).getByRole('button', { name: copy.form.create }));
    expect(await within(await card('مشدات')).findByRole('rowheader', { name: 'مشدات الركبة' })).toBeVisible();
    expect(post.body).toEqual({ name: 'مشدات الركبة', parent_id: 5, sort_order: 2 });
  });

  it('edits a subcategory, can move it to another main category, and shows server field errors', async () => {
    server.use(
      http.put(
        '*/categories/:id',
        () => fail(422, 'validation_failed', 'اسم الفئة مستخدم.', { name: ['اسم الفئة مستخدم.'] }),
        { once: true },
      ),
    );
    const put = captureBody('put', '*/categories/:id');
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await user.click(await screen.findByRole('button', { name: copy.page.editSubLabel('مراهم') }));
    const dialog = await screen.findByRole('dialog', { name: copy.form.editSubTitle('مراهم') });
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    expect(await within(dialog).findByText('اسم الفئة مستخدم.')).toBeVisible();
    await user.selectOptions(within(dialog).getByLabelText(copy.form.parent), 'صيادلة');
    await user.click(within(dialog).getByLabelText(copy.form.active));
    await user.click(within(dialog).getByRole('button', { name: copy.form.save }));
    const pharmacists = await card('صيادلة');
    expect(await within(pharmacists).findByRole('rowheader', { name: 'مراهم' })).toBeVisible();
    expect(within(await card('بشري')).queryByRole('rowheader', { name: 'مراهم' })).toBeNull();
    expect(put.body).toEqual({
      name: 'مراهم',
      parent_id: 4,
      description: null,
      sort_order: 2,
      is_active: false,
    });
  });

  it('disables the delete icon of a subcategory that has products, with the reason', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    const remove = await screen.findByRole('button', { name: copy.page.deleteSubLabel('حشوات') });
    expect(remove).toHaveAttribute('aria-disabled', 'true');
    expect(remove).toHaveAccessibleDescription(copy.page.deleteBlocked);
    await user.click(remove);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("shows the server's refusal (a race: products were added meanwhile) and disables deleting again", async () => {
    addEmptySubcategory();
    server.use(
      http.delete('*/categories/:id', () =>
        fail(422, 'validation_failed', HAS_PRODUCTS, { category: [HAS_PRODUCTS] }),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await user.click(await screen.findByRole('button', { name: copy.page.deleteSubLabel('فئة فارغة') }));
    const dialog = await screen.findByRole('dialog', { name: copy.remove.title('فئة فارغة') });
    const confirm = within(dialog).getByRole('button', { name: copy.remove.confirm('فئة فارغة') });
    await user.click(confirm);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(HAS_PRODUCTS);
    expect(confirm).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'إلغاء' })).toBeEnabled();
    expect(categoriesDb.find(90)).not.toBeNull();
  });

  it('deletes an empty subcategory after confirming', async () => {
    addEmptySubcategory();
    const user = userEvent.setup();
    renderAsSuperAdmin('/categories');
    await user.click(await screen.findByRole('button', { name: copy.page.deleteSubLabel('فئة فارغة') }));
    const dialog = await screen.findByRole('dialog', { name: copy.remove.title('فئة فارغة') });
    await user.click(within(dialog).getByRole('button', { name: copy.remove.confirm('فئة فارغة') }));
    await waitFor(() => {
      expect(screen.queryByRole('rowheader', { name: 'فئة فارغة' })).toBeNull();
    });
    expect(screen.getByText('تم الحذف بنجاح.')).toBeInTheDocument();
  });

  it('shows the error state with a retry when the tree fails', async () => {
    server.use(http.get('*/categories', () => fail(500, 'server_error', 'حدث خطأ في الخادم.')));
    renderAsSuperAdmin('/categories');
    expect(await screen.findByText('حدث خطأ في الخادم.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeVisible();
  });
});
