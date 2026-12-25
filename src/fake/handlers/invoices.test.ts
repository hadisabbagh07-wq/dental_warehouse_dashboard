import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { invoicesDb } from '../db/invoices';
import { productsDb } from '../db/products';
import { authDb, fakeUsers } from '../db/users';
import { resetFakeDb } from '../reset';
import { handlers } from './index';

afterEach(resetFakeDb);

async function call(method: string, path: string, body?: unknown, userIndex = 0) {
  const user = fakeUsers[userIndex];
  if (!user) throw new Error('no fake user');
  const response = await getResponse(
    handlers,
    new Request(`http://api.test${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${authDb.issueToken(user)}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
  if (!response) throw new Error(`no handler for ${method} ${path}`);
  const text = await response.text();
  return {
    status: response.status,
    text,
    json: JSON.parse(text) as { message: string; data: Record<string, unknown> },
  };
}

describe('fake invoices API (v12 rules + targets)', () => {
  it('lists newest first and filters by number, customer, seller, status, dates and payment (BF-04)', async () => {
    const all = await call('GET', '/invoices?per_page=50');
    const numbers = (all.json.data['items'] as { invoice_number: string }[]).map((row) => row.invoice_number);
    expect(numbers[0]).toBe('INV-202612-00014');
    // The two older debts (Oct and Nov) come last.
    expect(numbers.at(-1)).toBe('INV-202610-00015');
    const filtered = await call(
      'GET',
      '/invoices?customer_name=الشفاء&seller_id=4&status=final&from=2026-12-01&to=2026-12-31&payment_status=paid',
    );
    expect((filtered.json.data['items'] as { id: number }[]).map((row) => row.id)).toEqual([13]);
    const byNumber = await call('GET', '/invoices?search=00006');
    expect((byNumber.json.data['items'] as { id: number }[]).map((row) => row.id)).toEqual([6]);
  });

  it('sends real prices to the super admin only, as exact numbers', async () => {
    const superAdmin = await call('GET', '/invoices/9');
    expect(superAdmin.text).toContain('"real":{"usd":218.00,"syp":28990.00}');
    expect(superAdmin.text).toContain('"adjusted":{"usd":223.00,"syp":29660.00}');
    const admin = await call('GET', '/invoices/9', undefined, 1);
    expect(admin.text).not.toContain('real');
  });

  it('refuses to cancel with payments; voiding them first lets the cancel through and frees the stock', async () => {
    const stock = productsDb.find(1)?.stock_quantity ?? 0;
    expect((await call('POST', '/invoices/2/cancel', { reason: 'خطأ' }, 1)).status).toBe(403);
    expect((await call('POST', '/invoices/2/cancel', {})).status).toBe(422);
    const refused = await call('POST', '/invoices/2/cancel', { reason: 'خطأ' });
    expect(refused.status).toBe(422);
    // v14 wording and code.
    expect(refused.json.message).toBe(
      'على الفاتورة دفعات مسجّلة. أبطِل الدفعات أولاً (سوبر أدمن) ثم ألغِ الفاتورة.',
    );
    expect(refused.json.data).toMatchObject({ error_code: 'invoice_has_payments' });
    const paymentId = invoicesDb.find(2)?.payments[0]?.id ?? 0;
    expect((await call('POST', `/payments/${String(paymentId)}/void`, { reason: 'خطأ' })).status).toBe(200);
    const cancelled = await call('POST', '/invoices/2/cancel', { reason: 'خطأ' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.json.data['status']).toBe('cancelled');
    expect(productsDb.find(1)?.stock_quantity).toBe(stock + 2);
    expect((await call('POST', '/invoices/6/cancel', { reason: 'خطأ' })).status).toBe(422);
    // v14 history, newest first: the cancel, then the void before it, each with its reason and who did it.
    expect(cancelled.json.data['history']).toEqual([
      expect.objectContaining({
        action: 'cancel',
        action_label: 'إلغاء الفاتورة',
        reason: 'خطأ',
        user: { id: fakeUsers[0]?.id, name: fakeUsers[0]?.name },
        payment_id: null,
      }),
      expect.objectContaining({ action: 'payment_void', reason: 'خطأ', payment_id: paymentId }),
    ]);
    expect(cancelled.json.data).toMatchObject({ payment_status: 'unpaid', payment_status_label: 'دين' });
    const again = await call('POST', '/invoices/2/cancel', { reason: 'خطأ' });
    expect(again.json.data).toMatchObject({ error_code: 'invoice_cancelled' });
  });

  it('logs every final-invoice edit in history with its reason (v14)', async () => {
    const line = invoicesDb.find(12)?.lines[0];
    if (!line) throw new Error('fixture');
    const edited = await call('PATCH', `/invoices/12/items/${String(line.id)}`, {
      quantity: line.quantity + 1,
      reason: 'طلب الزبون',
    });
    expect(edited.status).toBe(200);
    expect(edited.json.data['history']).toEqual([
      expect.objectContaining({ action: 'edit', action_label: 'تعديل الفاتورة', reason: 'طلب الزبون' }),
    ]);
  });

  it('payment status: paid records the due; unpaid refused on walk-in and on a shared payment', async () => {
    const paid = await call('PATCH', '/invoices/12/payment-status', {
      payment_status: 'paid',
      currency: 'syp',
      method: 'cash',
    });
    expect(paid.text).toContain('"status":"paid"');
    const walkIn = await call('PATCH', '/invoices/4/payment-status', { payment_status: 'unpaid' });
    expect(walkIn.json.data['error_code']).toBe('customer_required');
    expect(walkIn.json.message).toBe('لا يمكن تحويل فاتورة بلا زبون إلى دين.');
    expect((await call('PATCH', '/invoices/5/payment-status', { payment_status: 'unpaid' })).status).toBe(
      422,
    );
    const unpaid = await call('PATCH', '/invoices/12/payment-status', { payment_status: 'unpaid' });
    expect(unpaid.text).toContain('"status":"unpaid"');
  });

  it('line edits need a reason, move stock and reprice on the server', async () => {
    const stock = productsDb.find(4)?.stock_quantity ?? 0;
    expect((await call('PATCH', '/invoices/12/items/24', { quantity: 12 })).status).toBe(422);
    expect((await call('PATCH', '/invoices/12/items/24', { quantity: 12, reason: 'x' }, 1)).status).toBe(403);
    const changed = await call('PATCH', '/invoices/12/items/24', { quantity: 12, reason: 'زيادة' });
    expect(changed.status).toBe(200);
    expect(productsDb.find(4)?.stock_quantity).toBe(stock - 2);
    const priced = await call('PUT', '/invoices/12/prices', {
      currency: 'syp',
      items: [{ id: 24, adjusted_unit_price: '296' }],
      reason: 'خصم',
    });
    expect(priced.text).toContain('"adjusted_unit_price":{"usd":2.23,"syp":300.00}');
    expect((await call('DELETE', '/invoices/14/items/29', { reason: 'x' })).json.message).toContain(
      'آخر سطر',
    );
    expect((await call('PATCH', '/invoices/6/items/13', { quantity: 0, reason: 'x' })).status).toBe(422);
  });
});
