import { getResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { customersDb } from '../db/customers';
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
type Row = Record<string, unknown>;
const items = (data: Record<string, unknown>) => data['items'] as Row[];

describe('fake customers API (v12 shape, no type; BF-37 debt)', () => {
  it('filters by search and debt, sends each row’s debt and no type', async () => {
    const all = await call('GET', '/customers?per_page=50');
    expect(items(all.json.data)).toHaveLength(8);
    expect(items(all.json.data).every((row) => !('type' in row) && !('type_label' in row))).toBe(true);
    const search = await call('GET', '/customers?search=صيدلية');
    expect(items(search.json.data).map((row) => row['name'])).toEqual(['صيدلية الشام', 'صيدلية الحياة']);
    const owing = await call('GET', '/customers?has_debt=1&per_page=50');
    expect(items(owing.json.data).map((row) => row['id'])).not.toContain(110);
    expect((await call('GET', '/customers?has_debt=0')).json.data['items']).toEqual([
      expect.objectContaining({ id: 110, name: 'رنا العلي' }),
    ]);
    expect((await call('GET', '/customers?search=0977')).text).toContain(
      '"debt":{"usd":57.50,"syp":7650.00}',
    );
  });

  it('creates, updates and deletes; refuses a missing name and a customer with invoices', async () => {
    const missing = await call('POST', '/customers', { phone: '0911' });
    expect(missing.status).toBe(422);
    expect(missing.json.data['errors']).toEqual({ name: ['اسم الزبون مطلوب.'] });
    const created = await call('POST', '/customers', {
      name: 'د. سامي',
      phone: '0911000000',
    });
    expect(created.status).toBe(201);
    const id = created.json.data['id'] as number;
    expect(created.json.data).toMatchObject({ name: 'د. سامي', phone: '0911000000' });
    expect(created.json.data).not.toHaveProperty('type');
    const updated = await call('PUT', `/customers/${String(id)}`, {
      name: 'د. سامي',
      phone: '',
    });
    expect(updated.json.data).toMatchObject({ name: 'د. سامي', phone: '' });
    expect((await call('DELETE', `/customers/${String(id)}`)).json.message).toBe('تم الحذف بنجاح.');
    expect(customersDb.find(id)).toBeNull();
    const refused = await call('DELETE', '/customers/103');
    expect(refused.status).toBe(422);
    expect(refused.json.message).toBe('لا يمكن حذف زبون له فواتير (2).');
  });

  it('works out the account from the invoices: debt, overdue, credit and open invoices', async () => {
    const account = await call('GET', '/customers/101/account');
    expect(account.text).toContain('"outstanding_debt":{"usd":63.00,"syp":8370.00}');
    expect(account.text).toContain('"credit":{"usd":15.00,"syp":2000.00}');
    expect(account.text).toContain('"net_balance":{"usd":48.00,"syp":6370.00}');
    expect(account.json.data['open_invoices_count']).toBe(1);
    const overdue = await call('GET', '/customers/103/account');
    expect(overdue.text).toContain('"overdue_debt":{"usd":186.00,"syp":24740.00}');
    const payments = await call('GET', '/customers/101/payments');
    expect(items(payments.json.data).map((row) => row['allocations'])).toEqual([
      [{ invoice_id: 2, invoice_number: 'INV-202611-00002', amount_usd: 97 }],
    ]);
  });
});

describe('fake debts and payments API (one ledger)', () => {
  it('agrees between /debts, /reports/debtors and /reports/debts', async () => {
    const debts = await call('GET', '/debts?sort=amount');
    expect(debts.text).toContain('"total_debt":{"usd":909.00,"syp":120890.00}');
    expect(debts.json.data['summary']).toMatchObject({
      debtors_count: 7,
      open_invoices: 8,
      overdue_invoices: 3,
    });
    // v14 debt aging covers the same open invoices (the split by age moves with the real clock).
    const aging = await call('GET', '/reports/debt-aging');
    expect(aging.text).toContain('"invoices_count":8,"total":{"usd":909.00,"syp":120890.00}');
    expect((aging.json.data['buckets'] as Row[]).map((b) => b['bucket'])).toEqual([
      '0_30',
      '31_60',
      '61_90',
      'over_90',
    ]);
    expect(items(aging.json.data['customers'] as Row)).toHaveLength(7);
    const debtors = items(debts.json.data['debtors'] as Row);
    expect(debtors[0]).toMatchObject({
      customer_name: 'عيادة النور',
      open_invoices: 2,
      oldest_invoice_at: '2026-10-02 10:15:00',
    });
    const report = await call('GET', '/reports/debtors?per_page=1');
    expect(report.text).toContain('"remaining":{"usd":409.00,"syp":54400.00}');
    const invoices = await call('GET', '/reports/debts?overdue=1&sort=oldest');
    expect(items(invoices.json.data['invoices'] as Row).map((row) => row['invoice_number'])).toEqual([
      'INV-202610-00015',
      'INV-202611-00016',
      'INV-202611-00001',
    ]);
    expect(invoices.text).toContain('"remaining":{"usd":450.00,"syp":59850.00}');
  });

  it('settles an invoice with its whole SYP remaining, and voiding the payment brings the debt back', async () => {
    const paid = await call('POST', '/invoices/9/payments', {
      amount: '29660.00',
      currency: 'syp',
      method: 'cash',
    });
    expect(paid.status).toBe(201);
    expect(paid.text).toContain('"value":{"usd":223.00,"syp":29660.00}');
    const id = paid.json.data['id'] as number;
    const after = await call('GET', '/customers/103/account');
    expect(after.text).toContain('"outstanding_debt":{"usd":186.00,"syp":24740.00}');
    expect((await call('POST', `/payments/${String(id)}/void`, {})).status).toBe(422);
    const voided = await call('POST', `/payments/${String(id)}/void`, { reason: 'خطأ' });
    expect(voided.json.data).toMatchObject({ is_voided: true, void_reason: 'خطأ' });
    expect((await call('GET', '/customers/103/account')).text).toContain('"outstanding_debt":{"usd":409.00');
    const voidedList = await call('GET', '/payments?voided=1');
    expect(items(voidedList.json.data).map((row) => row['id'])).toEqual([id]);
  });

  it('takes a debt in installments: part, then the rest, and refuses more than the remaining', async () => {
    const before = await call('GET', '/invoices/9');
    expect(before.text).toContain('"due":{"usd":223.00,"syp":29660.00}');
    const part = await call('POST', '/invoices/9/payments', {
      amount: '100',
      currency: 'usd',
      method: 'cash',
    });
    expect(part.status).toBe(201);
    expect(part.text).toContain('"amount":100.00');
    const partly = await call('GET', '/invoices/9');
    expect(partly.text).toContain('"due":{"usd":123.00,"syp":16360.00}');
    expect(partly.text).toContain('"status":"partial"');
    const over = await call('POST', '/invoices/9/payments', {
      amount: '123.01',
      currency: 'usd',
      method: 'cash',
    });
    expect(over.status).toBe(422);
    expect(over.json.message).toBe('المبلغ أكبر من المتبقي على الفاتورة (123 $ = 16,360 ل.س).');
    expect(over.json.data).toMatchObject({
      error_code: 'validation_failed',
      errors: { amount: [over.json.message] },
    });
    const rest = await call('POST', '/invoices/9/payments', {
      amount: '16360',
      currency: 'syp',
      method: 'card',
    });
    expect(rest.status).toBe(201);
    const paid = await call('GET', '/invoices/9');
    expect(paid.text).toContain('"due":{"usd":0.00,"syp":0.00}');
    expect(paid.text).toContain('"status":"paid"');
  });

  it('refuses a paid invoice or a bad body, and never turns a payment into store credit', async () => {
    expect(
      (await call('POST', '/invoices/12/payments', { amount: '70', currency: 'usd', method: 'card' })).status,
    ).toBe(422);
    await call('POST', '/invoices/12/payments', { amount: '63', currency: 'usd', method: 'card' });
    expect((await call('GET', '/customers/101/account')).text).toContain('"credit":{"usd":15.00');
    const again = await call('POST', '/invoices/12/payments', {
      amount: '1',
      currency: 'usd',
      method: 'cash',
    });
    expect(again.json.message).toBe('الفاتورة مدفوعة بالكامل.');
    const bad = await call('POST', '/invoices/9/payments', { amount: '0', currency: 'eur', method: 'cash' });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.json.data['errors'] as Row)).toEqual(['amount', 'currency']);
  });
});
