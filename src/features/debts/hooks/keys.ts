export const debtsKeys = {
  all: ['debts'] as const,
  summary: ['debts', 'summary'] as const,
  topDebtors: (limit: number) => ['debts', 'top-debtors', limit] as const,
};
