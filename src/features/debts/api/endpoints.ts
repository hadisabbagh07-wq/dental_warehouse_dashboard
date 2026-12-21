/** The only place debts paths are written (docs/api_contract.md §Debts). */
export const debtsEndpoints = {
  list: '/debts',
  debtors: '/reports/debtors',
} as const;
