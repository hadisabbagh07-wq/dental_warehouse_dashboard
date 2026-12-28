import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { productsCopy as copy } from '../copy';

/** Signs the fake super admin in and renders the app at `path`. */
function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const table = () => screen.findByRole('table', { name: copy.list.tableCaption });
const rowOf = async (name: string) => {
  const link = await screen.findByRole('link', { name });
  const row = link.closest('tr');
  if (!row) throw new Error(`no row for ${name}`);
  return row;
};

describe('ProductsPage (Phase 2a)', () => {
  // Tests run against the fake API (MSW), where the status filter exists (BF-11).
  beforeEach(() => {
    capabilities.productStatusFilter = true;
  });
  afterEach(() => {
    capabilities.productStatusFilter = false;
  });

  it('hides the status filter on the real API and ignores it in the URL (BF-11)', async () => {
    let query = '';
    server.use(
      http.get('*/products', ({ request }) => {
        query = new URL(request.url).search;
        return undefined;
      }),
    );
    capabilities.productStatusFilter = false;
    renderAsSuperAdmin('/products?active=inactive');
    await table();
    expect(screen.queryByLabelText(copy.filters.status)).not.toBeInTheDocument();
    expect(query).not.toContain('is_active');
    expect(screen.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeInTheDocument();
  });

  it('lists the first page with each product named prices, cost and stock', async () => {
    renderAsSuperAdmin('/products');
    const rows = within(await table()).getAllByRole('row');
    expect(rows).toHaveLength(16); // header + 15 per page
    expect(screen.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeInTheDocument();

    const dental = await rowOf('إبر تخدير 27G');
    expect(dental).toHaveTextContent('طبيب');
    expect(dental).toHaveTextContent('طالب');
    expect(dental).toHaveTextContent('$9.50');
    expect(dental).toHaveTextContent('$8.50');
    expect(dental).toHaveTextContent('$7.20'); // سعر التكلفة
    expect(dental).toHaveTextContent(copy.list.lowStock);

    const labs = await rowOf('أنابيب جمع الدم EDTA');
    expect(labs).toHaveTextContent('طبيب');
    expect(labs).toHaveTextContent('عموم');
    expect(labs).not.toHaveTextContent(copy.list.lowStock);
    expect(screen.queryByText(/السعر الأول|السعر الثاني/)).not.toBeInTheDocument();
  });

  it('lists products imported without a maker (manufacturer: null, v14)', async () => {
    const imported = productsDb.all().find((p) => p.name === 'إبر تخدير 27G');
    if (!imported) throw new Error('no fake product');
    productsDb.update(imported.id, { manufacturer: null, barcode: null, description: null, image_url: null });
    renderAsSuperAdmin('/products');
    const row = await rowOf('إبر تخدير 27G');
    expect(row).toHaveTextContent(imported.product_code);
    expect(row).not.toHaveTextContent(`${imported.product_code} ·`);
    expect(screen.queryByText('وصل ردّ غير متوقع', { exact: false })).not.toBeInTheDocument();
  });

  it('shows "غير محدد" for prices the server does not know, never 0 (v14 missing_prices / cost_missing)', async () => {
    const product = productsDb.all().find((p) => p.name === 'إبر تخدير 27G');
    if (!product) throw new Error('no fake product');
    productsDb.update(product.id, { prices: { first: product.prices.first, second: '0', cost: '0' } });
    renderAsSuperAdmin('/products');
    const row = await rowOf('إبر تخدير 27G');
    expect(within(row).getAllByText(copy.unknownPrice)).toHaveLength(2); // second price + cost
    expect(row).not.toHaveTextContent('$0.00');
    expect(row).not.toHaveTextContent(/(^|[^\d,])0 ل\.س/);
  });

  it('goes to the next page and keeps it in the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin('/products');
    await table();
    await user.click(screen.getByRole('button', { name: 'التالية' }));
    expect(await screen.findByText('صفحة 2 من 2 · 18 نتيجة')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(within(await table()).getAllByRole('row')).toHaveLength(4);
  });

  it('filters by main category key, then by subcategory', async () => {
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin('/products');
    await table();
    const sub = screen.getByLabelText(copy.filters.subcategory);
    expect(sub).toBeDisabled();
    await user.selectOptions(screen.getByLabelText(copy.filters.mainCategory), 'أسنان');
    expect(await screen.findByText('صفحة 1 من 1 · 7 نتيجة')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?key=dental');
    expect(sub).toBeEnabled();
    await user.selectOptions(sub, 'حشوات');
    expect(await screen.findByText('صفحة 1 من 1 · 3 نتيجة')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?key=dental&sub=11');
  });

  it('filters by status (fake-only until BF-11) and low stock', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/products');
    await table();
    await user.selectOptions(screen.getByLabelText(copy.filters.status), copy.status.inactive);
    const inactive = await rowOf('خيوط جراحية 3-0');
    expect(inactive).toHaveTextContent(copy.status.inactive);
    expect(await screen.findByText('صفحة 1 من 1 · 1 نتيجة')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(copy.filters.status), 'الكل');
    await user.click(screen.getByLabelText(copy.filters.lowStock));
    expect(await screen.findByText('صفحة 1 من 1 · 5 نتيجة')).toBeInTheDocument();
  });

  it('hides "بحاجة لإكمال" with the flag off and never sends it (BF-44)', async () => {
    capabilities.needsCompletion = false;
    let query = '';
    let counted = false;
    server.use(
      http.get('*/products/needs-completion/counts', () => {
        counted = true;
        return undefined;
      }),
      http.get('*/products', ({ request }) => {
        query = new URL(request.url).search;
        return undefined;
      }),
    );
    renderAsSuperAdmin('/products?needs=no_images');
    await table();
    expect(screen.queryByRole('group', { name: copy.needs.label })).not.toBeInTheDocument();
    expect(query).not.toContain('needs_completion');
    expect(counted).toBe(false);
    expect(screen.getByText('صفحة 1 من 2 · 18 نتيجة')).toBeInTheDocument();
  });

  it('"بحاجة لإكمال" (v15 BF-44): server counts per reason, filter, and back to all', async () => {
    capabilities.needsCompletion = true;
    const queries: URLSearchParams[] = [];
    const counted: URLSearchParams[] = [];
    server.use(
      http.get('*/products/needs-completion/counts', ({ request }) => {
        counted.push(new URL(request.url).searchParams);
        return undefined;
      }),
      http.get('*/products', ({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products');
    await table();
    const group = screen.getByRole('group', { name: copy.needs.label });
    const chip = (name: string) => within(group).getByRole('button', { name });
    expect(await within(group).findByRole('button', { name: copy.needs.any('18') })).toBeInTheDocument();
    expect(chip(copy.needs.reason(copy.needs.reasons.no_description, '8'))).toBeInTheDocument();
    expect(chip(copy.needs.reason(copy.needs.reasons.missing_prices, '1'))).toBeInTheDocument();
    expect(chip(copy.needs.off)).toHaveAttribute('aria-pressed', 'true');

    await user.click(chip(copy.needs.reason(copy.needs.reasons.no_description, '8')));
    expect(await screen.findByText('صفحة 1 من 1 · 8 نتيجة')).toBeInTheDocument();
    const asked = queries.at(-1);
    expect(asked?.get('needs_completion')).toBe('1');
    expect(asked?.get('reason')).toBe('no_description');
    expect(screen.queryByRole('link', { name: 'إبر تخدير 27G' })).toBeNull();
    // v15: counts come from their own path, over the list filters only (no page, no reason),
    // so choosing a reason does not ask for them again.
    expect(counted).toHaveLength(1);
    expect([...(counted[0]?.keys() ?? [])]).toEqual([]);

    // Pressing the chosen reason again shows every product.
    await user.click(chip(copy.needs.reason(copy.needs.reasons.no_description, '8')));
    expect(await screen.findByText('صفحة 1 من 2 · 18 نتيجة')).toBeInTheDocument();
    expect(queries.at(-1)?.get('needs_completion')).toBeNull();
    capabilities.needsCompletion = false;
  });

  it('searches after a pause and offers to clear filters when nothing matches', async () => {
    const user = userEvent.setup();
    const { router } = renderAsSuperAdmin('/products');
    await table();
    await user.type(screen.getByLabelText(copy.filters.search), 'كومبوزيت');
    expect(await screen.findByText('صفحة 1 من 1 · 2 نتيجة')).toBeInTheDocument();
    await user.type(screen.getByLabelText(copy.filters.manufacturer), 'غير موجود');
    expect(await screen.findByText(copy.list.noMatchTitle)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: copy.list.clearFilters }));
    expect(await screen.findByText('صفحة 1 من 2 · 18 نتيجة')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
    expect(screen.getByLabelText(copy.filters.search)).toHaveValue('');
  });

  it('shows the server error with a retry', async () => {
    let fails = true;
    server.use(
      http.get('*/products', () => (fails ? fail(500, 'server_error', 'تعذّر جلب المنتجات.') : undefined)),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products');
    expect(await screen.findByText('تعذّر جلب المنتجات.')).toBeInTheDocument();
    fails = false;
    await user.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    await waitFor(async () => {
      expect(await table()).toBeInTheDocument();
    });
  });

  it('says what to do when there are no products at all', async () => {
    server.use(
      http.get('*/products', () =>
        Response.json({
          success: true,
          code: 200,
          message: 'ok',
          data: { items: [], pagination: { current_page: 1, last_page: 1, per_page: 15, total: 0 } },
        }),
      ),
    );
    renderAsSuperAdmin('/products');
    expect(await screen.findByText(copy.list.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: copy.list.add }).length).toBeGreaterThan(0);
  });
});

describe('ProductsPage – "نقل إلى فئة" (v14)', () => {
  const bulk = copy.bulk;

  it('moves the selected products to a subcategory with one PATCH /products/bulk', async () => {
    let body: unknown;
    server.use(
      http.patch('*/products/bulk', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products');
    await table();
    await user.click(screen.getByRole('checkbox', { name: bulk.selectRow('كومبوزيت ضوئي فيلتك Z350') }));
    await user.click(screen.getByRole('checkbox', { name: bulk.selectRow('باراسيتامول 500 ملغ') }));
    const bar = screen.getByRole('region', { name: bulk.selected(2) });
    await user.click(within(bar).getByRole('button', { name: bulk.move }));
    const dialog = screen.getByRole('dialog', { name: bulk.title(2) });
    await user.click(within(dialog).getByRole('button', { name: bulk.confirm(2) }));
    expect(within(dialog).getByText(bulk.chooseCategory)).toBeVisible();
    await user.selectOptions(within(dialog).getByLabelText(bulk.mainCategory), 'مخابر');
    await user.selectOptions(within(dialog).getByLabelText(bulk.subcategory), 'أنابيب وعينات');
    await user.click(within(dialog).getByRole('button', { name: bulk.confirm(2) }));
    expect(await screen.findByText(`تم التعديل بنجاح. ${bulk.done(2, 'أنابيب وعينات')}`)).toBeInTheDocument();
    expect(body).toEqual({ product_ids: [1, 2], category_id: 41 });
    expect(productsDb.find(1)?.category.id).toBe(41);
    expect(productsDb.find(2)?.category.id).toBe(41);
    expect(screen.queryByRole('region', { name: bulk.selected(2) })).not.toBeInTheDocument();
  });

  it('selects a whole page, keeps the selection, and shows a refusal without moving anything', async () => {
    server.use(
      http.patch('*/products/bulk', () =>
        fail(422, 'validation_failed', 'في منتجات مو موجودة، وما انتقل شي.', { product_ids: ['…'] }),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products');
    await table();
    await user.click(screen.getByRole('checkbox', { name: bulk.selectPage }));
    const count = screen.getAllByRole('checkbox', { checked: true }).length - 1;
    const bar = screen.getByRole('region', { name: bulk.selected(count) });
    await user.click(within(bar).getByRole('button', { name: bulk.move }));
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(bulk.mainCategory), 'أسنان');
    await user.click(within(dialog).getByRole('button', { name: bulk.confirm(count) }));
    expect(await within(dialog).findByText('في منتجات مو موجودة، وما انتقل شي.')).toBeVisible();
    expect(productsDb.find(1)?.category.id).toBe(11);
    await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    await user.click(screen.getByRole('button', { name: bulk.clear }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
