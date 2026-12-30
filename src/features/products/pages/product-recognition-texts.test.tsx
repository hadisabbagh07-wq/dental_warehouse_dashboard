import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { appRoutes } from '@/app/routes';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { fail } from '@/fake/handlers/envelope';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { productSchema } from '../api/schemas';
import { productsCopy } from '../copy';

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

const copy = productsCopy.form;
const texts = copy.recognition;
const line = (n: number) => screen.getByLabelText(texts.line(n));
const add = () => screen.getByRole('button', { name: texts.add });
const save = () => screen.getByRole('button', { name: copy.save });

/** Captures the PATCH body and lets the fake API answer. */
function capturePatch() {
  const seen: { body?: unknown } = {};
  server.use(
    http.patch('*/products/:id', async ({ request }) => {
      seen.body = await request.clone().json();
      return undefined;
    }),
  );
  return seen;
}

describe('Recognition texts (v16)', () => {
  it('adds up to 5 LTR lines with the hint, and removes a line', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    expect(await screen.findByLabelText(copy.name)).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: `${texts.label} ${copy.optional}` }),
    ).toHaveAccessibleDescription(texts.hint);
    expect(line(1)).toHaveAttribute('dir', 'ltr');
    expect(screen.queryByRole('button', { name: texts.remove(1) })).not.toBeInTheDocument();
    await user.type(line(1), 'T1');
    for (let n = 2; n <= 5; n++) {
      await user.click(add());
      await user.type(line(n), `T${String(n)}`);
    }
    expect(screen.getByText(texts.maxReached)).toBeVisible();
    await user.click(add());
    expect(screen.queryByLabelText(texts.line(6))).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: texts.remove(2) }));
    expect(line(2)).toHaveValue('T3');
    expect(add()).toHaveFocus();
  });

  it('creates with the filled lines as Laravel array fields; none when empty', async () => {
    let form: FormData | undefined;
    server.use(
      http.post('*/products', async ({ request }) => {
        form = await request.clone().formData();
        return undefined;
      }),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/new');
    await user.type(await screen.findByLabelText(copy.name), 'شريط');
    await user.type(screen.getByLabelText(copy.manufacturer), 'أكيو');
    await user.selectOptions(screen.getByLabelText(copy.mainCategory), 'مخابر');
    await user.type(screen.getByLabelText('طبيب ($)'), '12');
    await user.type(screen.getByLabelText('عموم ($)'), '14');
    await user.type(screen.getByLabelText('سعر التكلفة ($)'), '9');
    await user.type(line(1), 'Accu-Chek ');
    await user.click(add());
    await user.click(add());
    await user.type(line(3), 'REF 06453970');
    await user.click(save());
    expect(await screen.findByRole('heading', { level: 1, name: 'شريط' })).toBeVisible();
    const sent = [...(form?.entries() ?? [])].filter(([key]) => key.startsWith('recognition_texts'));
    expect(sent).toEqual([
      ['recognition_texts[]', 'Accu-Chek'],
      ['recognition_texts[]', 'REF 06453970'],
    ]);
    expect(screen.getByText('REF 06453970')).toBeVisible();
    expect(screen.queryByText(productsCopy.details.warningsTitle)).not.toBeInTheDocument();
  });

  it('edits the whole list, and [] when the last text is removed', async () => {
    const seen = capturePatch();
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/1/edit');
    expect(await screen.findByLabelText(texts.line(1))).toHaveValue('Filtek Z350 XT');
    await user.click(screen.getByRole('button', { name: texts.remove(1) }));
    expect(line(1)).toHaveValue('REF 6020A2');
    await user.click(screen.getByRole('button', { name: texts.remove(1) }));
    expect(line(1)).toHaveValue('');
    await user.click(save());
    await waitFor(() => {
      expect(seen.body).toEqual({ recognition_texts: [] });
    });
    expect(productsDb.find(1)?.recognition_texts).toEqual([]);
  });

  it('sends nothing about the texts when they did not change', async () => {
    const seen = capturePatch();
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/1/edit');
    const name = await screen.findByLabelText(copy.name);
    await user.clear(name);
    await user.type(name, 'كومبوزيت');
    await user.click(add());
    await user.click(save());
    await waitFor(() => {
      expect(seen.body).toEqual({ name: 'كومبوزيت' });
    });
  });

  it('saves and shows the server warning about a text another product uses, until hidden', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/13/edit');
    await user.type(await screen.findByLabelText(texts.line(1)), 'ref 6020a2');
    await user.click(save());
    const alert = (await screen.findByText(productsCopy.details.warningsTitle)).closest('[role="alert"]');
    expect(alert).toHaveTextContent('النص «ref 6020a2» موجود أيضاً على المنتج «كومبوزيت ضوئي فيلتك Z350».');
    expect(productsDb.find(13)?.recognition_texts).toEqual(['ref 6020a2']);
    await user.click(screen.getByRole('button', { name: productsCopy.details.hideWarnings }));
    await waitFor(() => {
      expect(screen.queryByText(productsCopy.details.warningsTitle)).not.toBeInTheDocument();
    });
  });

  it('puts a server error on the line that holds the text (empty lines are not counted)', async () => {
    server.use(
      http.patch('*/products/:id', () =>
        fail(422, 'validation_failed', 'النص طويل.', { 'recognition_texts.0': ['النص طويل.'] }),
      ),
    );
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/13/edit');
    await screen.findByLabelText(texts.line(1));
    await user.click(add());
    await user.type(line(2), 'XXXX');
    await user.click(save());
    expect(await screen.findByText('النص طويل.')).toBeVisible();
    expect(line(2)).toHaveAttribute('aria-invalid', 'true');
    expect(line(1)).not.toHaveAttribute('aria-invalid');
  });

  it('checks each text before sending: 2 to 100 characters, no " | " (the Excel separator)', async () => {
    const seen = capturePatch();
    const user = userEvent.setup();
    renderAsSuperAdmin('/products/13/edit');
    await user.type(await screen.findByLabelText(texts.line(1)), 'A');
    await user.click(add());
    await user.type(line(2), 'REF 1 | REF 2');
    await user.click(save());
    expect(await screen.findByText(texts.invalidLength)).toBeVisible();
    expect(screen.getByText(texts.separator)).toBeVisible();
    expect(seen.body).toBeUndefined();
  });

  it('finds a product by its recognition text', async () => {
    renderAsSuperAdmin('/products?q=6020a2%20filtek-z350');
    expect((await screen.findAllByText('كومبوزيت ضوئي فيلتك Z350')).length).toBeGreaterThan(0);
    expect(screen.queryByText('باراسيتامول 500 ملغ')).not.toBeInTheDocument();
  });

  it('never fails a saved product because of the shape of its warnings', () => {
    const { warnings, recognition_texts } = productSchema.shape;
    expect(warnings.parse([{ code: 'recognition_text_shared', message: 'ب', products: [] }])).toEqual(['ب']);
    expect(warnings.parse({ any: 1 })).toEqual([]);
    expect(warnings.parse(undefined)).toEqual([]);
    expect(recognition_texts.parse(null)).toEqual([]);
  });
});
