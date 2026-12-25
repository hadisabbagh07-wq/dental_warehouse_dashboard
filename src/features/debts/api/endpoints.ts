/** The only place debts and payments paths are written (docs/api_contract.md §8). */
export const debtsEndpoints = {
  list: '/debts',
  debtors: '/reports/debtors',
  invoices: '/reports/debts',
  aging: '/reports/debt-aging',
  payments: '/payments',
  payInvoice: (id: number) => `/invoices/${String(id)}/payments`,
  voidPayment: (id: number) => `/payments/${String(id)}/void`,
} as const;
