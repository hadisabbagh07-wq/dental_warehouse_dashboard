/**
 * Fake debts (dev, e2e and tests only). Numbers match the approved Option B design
 * (12 overdue invoices, $2,140.50 total debt). Phase 7 adds the debtor rows.
 */
export const fakeDebtsSummary = {
  debtors_count: 12,
  open_invoices: 31,
  overdue_invoices: 12,
  total_debt: { usd: 2140.5, syp: 27826500 },
  overdue_debt: { usd: 960, syp: 12480000 },
} as const;
