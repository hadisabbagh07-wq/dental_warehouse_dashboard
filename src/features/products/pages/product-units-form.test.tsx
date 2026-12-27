import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { productsCopy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const copy = productsCopy.form;
const units = copy.units;
const save = () => screen.getByRole('button', { name: copy.save });

async function fillNewProduct(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(copy.name), 'شريط قياس السكر');
  await user.type(screen.getByLabelText(copy.manufacturer), 'أكيو');
  await user.selectOptions(screen.getByLabelText(copy.mainCategory), 'مخابر');
  await user.type(screen.getByLabelText('طبيب ($)'), '12.5');
  await user.type(screen.getByLabelText('عموم ($)'), '14.75');
  await user.type(screen.getByLabelText('سعر التكلفة ($)'), '9.1234');
}

describe('Product form units (v15 §7; hidden on the real API until Railway serves v15)', () => {
  it('has no units section on the real API and sends no units', async () => {
    let form: FormData | undefined;
    server.use(
      http.post('*/products', async ({ request }) => {
        form = await request.clone().formData();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    await fillNewProduct(user);
    expect(screen.queryByRole('button', { name: units.open })).not.toBeInTheDocument();
    await user.click(save());
    await screen.findByRole('heading', { level: 1, name: 'شريط قياس السكر' });
    expect([...(form?.keys() ?? [])].some((key) => key.startsWith('units'))).toBe(false);
  });

  it('starts collapsed, then sends the base unit and a box as Laravel array fields', async () => {
    capabilities.units = true;
    let form: FormData | undefined;
    server.use(
      http.post('*/products', async ({ request }) => {
        form = await request.clone().formData();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    await fillNewProduct(user);
    await user.click(screen.getByRole('button', { name: units.open }));
    expect(screen.getByRole('button', { name: units.add })).toBeDisabled();
    await user.selectOptions(await screen.findByLabelText(units.base), 'قطعة');
    await user.click(screen.getByRole('button', { name: units.add }));
    const box = screen.getByRole('group', { name: units.extra(1) });
    await user.selectOptions(within(box).getByLabelText(units.unit), 'علبة');
    await user.type(within(box).getByLabelText(units.factor('قطعة')), '10');
    expect(within(box).getByText(units.sentence('علبة', '10', 'قطعة'))).toBeVisible();
    await user.type(within(box).getByLabelText('طبيب، علبة ($)'), '120');
    await user.type(within(box).getByLabelText(units.barcode('علبة')), '629100');
    await user.type(within(box).getByLabelText(units.maxDiscount('عموم', 'علبة')), '5');
    await user.click(save());
    await screen.findByRole('heading', { level: 1, name: 'شريط قياس السكر' });
    const sent = Object.fromEntries([...(form?.entries() ?? [])].filter(([key]) => key.startsWith('units')));
    expect(sent).toEqual({
      'units[0][unit_id]': '1',
      'units[0][factor]': '1',
      'units[0][is_base]': '1',
      'units[1][unit_id]': '2',
      'units[1][factor]': '10',
      'units[1][is_base]': '0',
      'units[1][first_price]': '120',
      'units[1][barcode]': '629100',
      'units[1][first_max_discount_percent]': '',
      'units[1][second_max_discount_percent]': '5',
    });
    expect(productsDb.find(19)?.units?.map((u) => [u.unit_id, u.factor])).toEqual([
      [1, 1],
      [2, 10],
    ]);
  });

  it('checks the units before sending: base unit, a repeated unit or factor, a factor of 2 or more', async () => {
    capabilities.units = true;
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    await fillNewProduct(user);
    await user.click(screen.getByRole('button', { name: units.open }));
    await user.selectOptions(await screen.findByLabelText(units.base), 'قطعة');
    await user.click(screen.getByRole('button', { name: units.add }));
    await user.click(screen.getByRole('button', { name: units.add }));
    expect(screen.getByRole('button', { name: units.add })).toBeDisabled();
    expect(screen.getByText(units.maxReached)).toBeVisible();
    const first = screen.getByRole('group', { name: units.extra(1) });
    const second = screen.getByRole('group', { name: units.extra(2) });
    await user.selectOptions(within(first).getByLabelText(units.unit), 'قطعة');
    await user.type(within(first).getByLabelText(units.factor('قطعة')), '1');
    await user.click(save());
    expect(await within(first).findByText(units.duplicate)).toBeVisible();
    expect(within(first).getByText(units.invalidFactor)).toBeVisible();
    expect(within(second).getByText(units.chooseUnit)).toBeVisible();
    const firstFactor = within(first).getByLabelText(units.factor('قطعة'));
    await user.clear(firstFactor);
    await user.type(firstFactor, '10');
    await user.type(within(second).getByLabelText(units.factor('قطعة')), '10');
    await user.click(save());
    expect(await within(second).findByText(units.duplicateFactor)).toBeVisible();
    await user.click(within(second).getByRole('button', { name: units.removeUnnamed }));
    expect(screen.queryByRole('group', { name: units.extra(2) })).not.toBeInTheDocument();
  });

  it('edits: prefilled from the server, PATCHes the whole list (empty prices left out)', async () => {
    capabilities.units = true;
    let body: unknown;
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/2/edit');
    expect(await screen.findByLabelText(units.base)).toHaveValue('4');
    const box = screen.getByRole('group', { name: units.extra(1) });
    const price = within(box).getByLabelText('صيدلي، علبة ($)');
    expect(price).toHaveValue('11.50');
    // v15 has no suggested prices: the hint only says what an empty box means.
    expect(price).toHaveAccessibleDescription(units.emptyPrice);
    const carton = screen.getByRole('group', { name: units.extra(2) });
    // A price the server doesn't know starts empty.
    expect(within(carton).getByLabelText('عموم، كرتونة ($)')).toHaveValue('');
    await user.clear(price);
    await user.type(price, '12');
    await user.click(save());
    await waitFor(() => {
      expect(body).toMatchObject({ price_currency: 'usd' });
    });
    expect(body).toEqual({
      price_currency: 'usd',
      units: [
        { unit_id: 4, factor: 1, is_base: true },
        {
          unit_id: 2,
          factor: 10,
          is_base: false,
          first_price: '12',
          second_price: '14.00',
          barcode: '6291000020010',
          first_max_discount_percent: '5',
          second_max_discount_percent: null,
        },
        {
          unit_id: 3,
          factor: 500,
          is_base: false,
          first_price: '550.00',
          barcode: null,
          first_max_discount_percent: null,
          second_max_discount_percent: null,
        },
      ],
    });
  });

  it('sends nothing about units when they did not change', async () => {
    capabilities.units = true;
    let body: unknown;
    server.use(
      http.patch('*/products/:id', async ({ request }) => {
        body = await request.clone().json();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/2/edit');
    const name = await screen.findByLabelText(copy.name);
    await user.type(name, ' 2');
    await user.click(save());
    await waitFor(() => {
      expect(body).toEqual({ name: 'باراسيتامول 500 ملغ 2' });
    });
  });

  it('maps a server error on units.1.factor to the first extra unit', async () => {
    capabilities.units = true;
    server.use(
      http.patch('*/products/:id', () =>
        fail(422, 'validation_failed', 'المعامل لازم يكون أكبر.', {
          'units.1.factor': ['المعامل لازم يكون أكبر.'],
        }),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/2/edit');
    const box = await screen.findByRole('group', { name: units.extra(1) });
    const factor = within(box).getByLabelText(units.factor('شريط'));
    await user.clear(factor);
    await user.type(factor, '12');
    await user.click(save());
    expect(await within(box).findByText('المعامل لازم يكون أكبر.')).toBeVisible();
    expect(factor).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows the units on the product page, as the server sent them', async () => {
    capabilities.units = true;
    renderAsSuperAdmin('/products/2');
    const table = await screen.findByRole('table', { name: productsCopy.unitsCard.title });
    const rows = within(table).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('شريط (الأساسية)');
    expect(rows[2]).toHaveTextContent('علبة10 شريط$11.50');
    expect(rows[2]).toHaveTextContent('6291000020010صيدلي 5%');
    expect(rows[3]).toHaveTextContent(productsCopy.unknownPrice);
  });
});
