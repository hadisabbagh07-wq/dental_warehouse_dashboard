import { describe, expect, it } from 'vitest';
import {
  emptyPurchaseForm,
  formToRequest,
  newLine,
  purchaseFormSchema,
  serverFieldOf,
} from './purchase-form-schema';

const product = { id: 7, name: 'x', code: 'X-1', category: { id: 2, key: 'labs', parent: null }, stock: 3 };

describe('purchase form', () => {
  it('refuses a future date and zero prices; keeps typed decimals exactly', () => {
    const schema = purchaseFormSchema('2026-12-16');
    const future = schema.safeParse({
      ...emptyPurchaseForm('2026-12-17'),
      supplier_name: 's',
      lines: [{ ...newLine(product), quantity: '1', unit_cost: '0.00' }],
    });
    expect(future.success).toBe(false);
    expect(new Set(future.error?.issues.map((i) => i.path.join('.')))).toEqual(
      new Set(['purchased_at', 'lines.0.unit_cost']),
    );
    const values = schema.parse({
      ...emptyPurchaseForm('2026-12-16'),
      supplier_name: ' مورد ',
      lines: [
        { ...newLine(product), quantity: '٣', unit_cost: '1,250.5', first_price: '0.0001', second_price: '' },
      ],
    });
    expect(formToRequest(values)).toEqual({
      supplier_name: 'مورد',
      purchased_at: '2026-12-16',
      currency: 'usd',
      update_cost_price: true,
      items: [{ product_id: 7, quantity: 3, unit_cost: '1250.5', first_price: '0.0001' }],
    });
  });

  it('maps server error keys to form fields', () => {
    expect(serverFieldOf('supplier_name')).toBe('supplier_name');
    expect(serverFieldOf('items')).toBe('lines');
    expect(serverFieldOf('items.2.unit_cost')).toBe('lines.2.unit_cost');
    expect(serverFieldOf('items.2.product_id')).toBeNull();
    expect(serverFieldOf('update_cost_price')).toBeNull();
  });
});
