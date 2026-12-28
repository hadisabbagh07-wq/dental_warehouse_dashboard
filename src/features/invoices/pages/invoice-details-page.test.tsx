import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { transport } from '@/app/api';
import { capabilities } from '@/app/capabilities';
import { appRoutes } from '@/app/routes';
import { invoicesDb } from '@/fake/db/invoices';
import { productsDb } from '@/fake/db/products';
import { authDb, fakeUsers } from '@/fake/db/users';
import { server } from '@/fake/node';
import { renderAuth } from '@/features/auth/test/render-auth';
import { invoicesCopy } from '../copy';

const copy = invoicesCopy.details;
const actions = invoicesCopy.actions;

function renderAsSuperAdmin(path: string) {
  const superAdmin = fakeUsers[0];
  if (!superAdmin) throw new Error('no fake super admin');
  transport.startSession(authDb.issueToken(superAdmin));
  return renderAuth(path, appRoutes());
}

/** Records the JSON body of every write to `path` (MSW still answers it). */
function recordBodies(method: 'post' | 'patch' | 'put' | 'delete', path: string) {
  const bodies: unknown[] = [];
  server.use(
    http[method](path, async ({ request }) => {
      bodies.push(await request.clone().json());
      return undefined;
    }),
  );
  return bodies;
}

const lines = async () => within(await screen.findByRole('table', { name: copy.lines }));

describe('InvoiceDetailsPage (Phase 5)', () => {
  beforeEach(() => {
    capabilities.removeInvoiceLine = true;
  });
  afterEach(() => {
    capabilities.removeInvoiceLine = false;
  });

  it('shows price names, the real price next to the selling price, and the server totals', async () => {
    renderAsSuperAdmin('/invoices/9');
    const table = await lines();
    const rows = table.getAllByRole('row');
    expect(rows[1]?.textContent).toBe(
      'جهاز تبييض محمولطبيب1$180.0023,940 ل.س$185.0024,610 ل.س$185.0024,610 ل.س',
    );
    expect(table.getByRole('row', { name: new RegExp(copy.realTotal) }).textContent).toContain('$218.00');
    expect(table.getByRole('row', { name: new RegExp(copy.total) }).textContent).toContain('$223.00');
    expect(screen.getByText('عيادة النور')).toBeVisible();
    expect(screen.getByText(copy.paymentsEmpty)).toBeVisible();
    expect(await screen.findByText(copy.returnsEmpty)).toBeVisible();
  });

  it('shows returns, the replacement link and no actions on a replaced invoice', async () => {
    renderAsSuperAdmin('/invoices/6');
    await lines();
    expect(screen.getAllByRole('link', { name: 'INV-202612-00007' })[0]).toHaveAttribute(
      'href',
      '/invoices/7',
    );
    expect(screen.getByText(copy.returned(1))).toBeVisible();
    expect(await screen.findByText('RET-202612-00001')).toBeVisible();
    expect(screen.getByText('إبر تخدير 27G × 1')).toBeVisible();
    expect(screen.queryByRole('button', { name: actions.cancel })).toBeNull();
    expect(screen.queryByRole('button', { name: actions.editPrices })).toBeNull();
  });

  it('a replaced invoice shows where its balance went, never a remaining amount or a payment badge', async () => {
    renderAsSuperAdmin('/invoices/6');
    await lines();
    const moved = screen.getByText(copy.balanceMoved, { exact: false });
    expect(moved).toHaveTextContent(`${copy.balanceMoved} INV-202612-00007`);
    expect(within(moved).getByRole('link', { name: 'INV-202612-00007' })).toHaveAttribute(
      'href',
      '/invoices/7',
    );
    expect(moved.textContent).not.toContain('$');
    expect(screen.queryByText(invoicesCopy.payment.unpaid)).toBeNull();
    expect(screen.queryByText('$93.00', { selector: 'dd *' })).toBeNull();
  });

  it('cancel: reason required, server refusal shown, payments voided, then cancelled', async () => {
    const cancels = recordBodies('post', '*/invoices/2/cancel');
    const voids = recordBodies('post', '*/payments/:id/void');
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/2');
    await user.click(await screen.findByRole('button', { name: actions.cancel }));
    const dialog = await screen.findByRole('dialog', { name: actions.cancelTitle('INV-202611-00002') });
    expect(dialog).toHaveTextContent('كومبوزيت ضوئي فيلتك Z350+2');
    expect(dialog).toHaveTextContent('$97.00');
    const confirm = within(dialog).getByRole('button', { name: actions.cancelConfirm('INV-202611-00002') });
    await user.click(confirm);
    expect(within(dialog).getByText(actions.reasonRequired)).toBeVisible();
    expect(cancels).toHaveLength(0);
    await user.type(within(dialog).getByLabelText(actions.reason), 'خطأ بالبيع');
    await user.click(confirm);
    expect(
      await within(dialog).findByText(
        'على الفاتورة دفعات مسجّلة. أبطِل الدفعات أولاً (سوبر أدمن) ثم ألغِ الفاتورة.',
      ),
    ).toBeVisible();
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: actions.voidPayments(1) }));
    await user.click(within(dialog).getByRole('button', { name: actions.voidConfirm(1) }));
    expect(await within(dialog).findByText(actions.voidDone)).toBeVisible();
    expect(voids).toEqual([{ reason: 'خطأ بالبيع' }]);
    await waitFor(() => {
      expect(confirm).toBeEnabled();
    });
    await user.click(confirm);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(cancels).toEqual([{ reason: 'خطأ بالبيع' }, { reason: 'خطأ بالبيع' }]);
    expect((await screen.findAllByText('ملغاة')).length).toBeGreaterThan(0);
    expect(invoicesDb.find(2)?.status).toBe('cancelled');
    // v14 history, newest first, and the reason at the top of the now-cancelled invoice.
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent(copy.cancelledTitle);
    expect(notice).toHaveTextContent(copy.cancelledReason('خطأ بالبيع'));
    const history = within(
      screen.getByRole('heading', { name: copy.history }).closest('section') ?? document.body,
    )
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(history).toHaveLength(2);
    expect(history[0]).toContain('إلغاء الفاتورة');
    expect(history[1]).toContain('إبطال دفعة');
    expect(history[1]).toContain(copy.historyReason('خطأ بالبيع'));
  });

  it('a cancelled invoice shows its reason, who cancelled it and when, at the top and in "سجل العمليات"', async () => {
    renderAsSuperAdmin('/invoices/8');
    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent(copy.cancelledTitle);
    expect(notice).toHaveTextContent(copy.cancelledReason('انعملت مرتين بالغلط'));
    expect(notice).toHaveTextContent('ألغاها المدير العام في');
    expect(notice).toHaveTextContent('9 كانون الأول 2026');
    const section = screen.getByRole('heading', { name: copy.history }).closest('section');
    if (!section) throw new Error('no history card');
    expect(within(section).getByRole('listitem')).toHaveTextContent('إلغاء الفاتورة');
    expect(within(section).getByRole('listitem')).toHaveTextContent(copy.historyBy('المدير العام'));
    expect(screen.queryByRole('button', { name: actions.cancel })).toBeNull();
  });

  it('"سجل العمليات" says so when there is nothing yet', async () => {
    renderAsSuperAdmin('/invoices/12');
    const section = (await screen.findByRole('heading', { name: copy.history })).closest('section');
    if (!section) throw new Error('no history card');
    expect(section).toHaveTextContent(copy.historyEmpty);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('"سجل العمليات" says "بواسطة النظام" and "بدون سبب" for an entry the server made alone', async () => {
    invoicesDb.find(12)?.history.unshift({
      action: 'payment_void',
      reason: null,
      user_id: null,
      payment_id: 5,
      at: '2026-12-14T08:30:00+00:00',
    });
    renderAsSuperAdmin('/invoices/12');
    const section = (await screen.findByRole('heading', { name: copy.history })).closest('section');
    if (!section) throw new Error('no history card');
    const entry = await within(section).findByRole('listitem');
    expect(entry).toHaveTextContent('إبطال دفعة');
    expect(entry).toHaveTextContent(copy.historySystem);
    expect(entry).toHaveTextContent(copy.historyNoReason);
  });

  it('payment status: unpaid is disabled on a walk-in invoice with the reason', async () => {
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/4');
    await user.click(await screen.findByRole('button', { name: actions.paymentStatus }));
    const dialog = await screen.findByRole('dialog');
    const unpaid = within(dialog).getByRole('radio', {
      name: new RegExp(actions.markUnpaid.replace(/[()]/g, '.')),
    });
    expect(unpaid).toBeDisabled();
    expect(unpaid).toHaveAccessibleDescription(actions.walkInNoDebt);
    expect(within(dialog).getByRole('radio', { name: new RegExp(`^${actions.markPaid}`) })).toBeDisabled();
  });

  it('payment status: paid records the server’s due in the chosen currency and method', async () => {
    const bodies = recordBodies('patch', '*/invoices/12/payment-status');
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/12');
    await user.click(await screen.findByRole('button', { name: actions.paymentStatus }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('$63.00');
    await user.click(within(dialog).getByRole('button', { name: invoicesCopy.currency.syp }));
    await user.selectOptions(within(dialog).getByLabelText(actions.method), 'تحويل بنكي');
    await user.click(within(dialog).getByRole('button', { name: actions.savePaid('INV-202612-00012') }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(bodies).toEqual([{ payment_status: 'paid', currency: 'syp', method: 'bank_transfer' }]);
    expect(await screen.findAllByText(invoicesCopy.payment.paid)).not.toHaveLength(0);
  });

  it('changes a quantity with its stock effect and a reason', async () => {
    const bodies = recordBodies('patch', '*/invoices/12/items/:item');
    const stock = productsDb.find(4)?.stock_quantity ?? 0;
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/12');
    await user.click(
      (await lines()).getByRole('button', { name: actions.editQuantity('سنابل ماسة كروية FG') }),
    );
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText(actions.quantity);
    await user.clear(field);
    await user.type(field, '١٣');
    expect(dialog).toHaveTextContent(actions.quantityEffectMore(3));
    await user.type(within(dialog).getByLabelText(actions.reason), 'طلب إضافي');
    await user.click(within(dialog).getByRole('button', { name: actions.saveQuantity }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(bodies).toEqual([{ quantity: 13, reason: 'طلب إضافي' }]);
    expect(productsDb.find(4)?.stock_quantity).toBe(stock - 3);
  });

  it('sends only the changed prices, exactly as typed, with the currency and reason', async () => {
    const bodies = recordBodies('put', '*/invoices/12/prices');
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/12');
    await user.click(await screen.findByRole('button', { name: actions.editPrices }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(actions.reason), 'خصم');
    await user.click(within(dialog).getByRole('button', { name: actions.savePrices }));
    expect(within(dialog).getByText(actions.pricesUnchanged)).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: invoicesCopy.currency.syp }));
    const price = within(dialog).getByLabelText(actions.priceFor('حشوة مؤقتة لون A1'));
    expect(price).toHaveValue('800');
    await user.clear(price);
    await user.type(price, '٧٥٠');
    await user.click(within(dialog).getByRole('button', { name: actions.savePrices }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(bodies).toEqual([
      { currency: 'syp', items: [{ id: 25, adjusted_unit_price: '750' }], reason: 'خصم' },
    ]);
  });

  it('adds a product and removes a line, each with a reason', async () => {
    const adds = recordBodies('post', '*/invoices/12/items');
    const removes = recordBodies('delete', '*/invoices/12/items/:item');
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/12');
    await user.click(await screen.findByRole('button', { name: actions.addItem }));
    let dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(actions.productSearch), 'كمامات');
    await user.click(await within(dialog).findByRole('button', { name: /كمامات جراحية/ }));
    await user.clear(within(dialog).getByLabelText(actions.quantity));
    await user.type(within(dialog).getByLabelText(actions.quantity), '5');
    await user.type(within(dialog).getByLabelText(actions.reason), 'نسي البائع');
    await user.click(within(dialog).getByRole('button', { name: actions.saveAdd }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(adds).toEqual([{ product_id: 7, quantity: 5, reason: 'نسي البائع' }]);
    expect(await screen.findByRole('link', { name: 'كمامات جراحية' })).toBeVisible();

    await user.click((await lines()).getByRole('button', { name: actions.removeLine('مادة طبع سيليكون') }));
    dialog = await screen.findByRole('dialog', {
      name: actions.removeTitle('مادة طبع سيليكون', 'INV-202612-00012'),
    });
    expect(dialog).toHaveTextContent('$21.00');
    await user.type(within(dialog).getByLabelText(actions.reason), 'ألغاه الزبون');
    await user.click(within(dialog).getByRole('button', { name: actions.removeConfirm('مادة طبع سيليكون') }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(removes).toEqual([{ reason: 'ألغاه الزبون' }]);
  });

  it('changes the customer and notes with a reason', async () => {
    const bodies = recordBodies('patch', '*/invoices/9');
    const user = userEvent.setup();
    renderAsSuperAdmin('/invoices/9');
    await user.click(await screen.findByRole('button', { name: actions.editCustomer }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(actions.customerSearch), 'ليلى');
    await user.click(await within(dialog).findByRole('button', { name: /د. ليلى حداد/ }));
    await user.type(within(dialog).getByLabelText(actions.reason), 'الزبون الصحيح');
    await user.click(within(dialog).getByRole('button', { name: actions.saveCustomer }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(bodies).toEqual([{ customer_id: 101, reason: 'الزبون الصحيح' }]);
    expect(await screen.findByText('د. ليلى حداد')).toBeVisible();
  });
});

describe('InvoiceDetailsPage units (proposed v15, fake-only)', () => {
  it("shows each line's unit name, as at sale time, only when units are on", async () => {
    capabilities.units = false;
    renderAsSuperAdmin('/invoices/1');
    let row = (await lines()).getByRole('row', { name: /باراسيتامول/ });
    expect(row).not.toHaveTextContent('شريط');
    cleanup();
    capabilities.units = true;
    renderAsSuperAdmin('/invoices/1');
    row = (await lines()).getByRole('row', { name: /باراسيتامول/ });
    expect(row).toHaveTextContent('100شريط');
    expect((await lines()).getByRole('row', { name: /قفازات/ })).toHaveTextContent('20زوج');
  });
});
