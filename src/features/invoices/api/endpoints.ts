/** The only place invoice, payment-void, seller and customer-picker paths are written (§6–8, §10). */
export const invoiceEndpoints = {
  list: '/invoices',
  one: (id: number) => `/invoices/${String(id)}`,
  returns: (id: number) => `/invoices/${String(id)}/returns`,
  cancel: (id: number) => `/invoices/${String(id)}/cancel`,
  paymentStatus: (id: number) => `/invoices/${String(id)}/payment-status`,
  items: (id: number) => `/invoices/${String(id)}/items`,
  item: (id: number, item: number) => `/invoices/${String(id)}/items/${String(item)}`,
  prices: (id: number) => `/invoices/${String(id)}/prices`,
  update: (id: number) => `/invoices/${String(id)}`,
  voidPayment: (paymentId: number) => `/payments/${String(paymentId)}/void`,
  users: '/users',
  customers: '/customers',
} as const;
