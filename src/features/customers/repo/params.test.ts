import { afterEach, describe, expect, it } from 'vitest';
import { capabilities } from '@/app/capabilities';
import { debtInvoiceParams } from '@/features/debts/repo/HttpDebtsRepo';
import { customerListParams } from './HttpCustomersRepo';

afterEach(() => {
  capabilities.customerType = false;
  capabilities.customerDebt = false;
});

describe('list params', () => {
  it('sends customer type and debt only where the server has them', () => {
    const filters = { page: 2, search: 'نور', type: 'lab', debt: 'without' } as const;
    expect(customerListParams(filters)).toEqual({ page: 2, per_page: 15, search: 'نور' });
    capabilities.customerType = true;
    capabilities.customerDebt = true;
    expect(customerListParams(filters)).toEqual({
      page: 2,
      per_page: 15,
      search: 'نور',
      type: 'lab',
      has_debt: 0,
    });
    expect(customerListParams({ page: 1, search: '', type: 'all', debt: 'all' })).toEqual({
      page: 1,
      per_page: 15,
    });
  });

  it('leaves empty debt-invoice filters out', () => {
    expect(debtInvoiceParams({ page: 1, customer: '', overdue: false, sort: 'remaining' })).toEqual({
      page: 1,
      per_page: 15,
      sort: 'remaining',
    });
    expect(debtInvoiceParams({ page: 3, customer: 'الحياة', overdue: true, sort: 'newest' })).toEqual({
      page: 3,
      per_page: 15,
      sort: 'newest',
      customer_name: 'الحياة',
      overdue: 1,
    });
  });
});
