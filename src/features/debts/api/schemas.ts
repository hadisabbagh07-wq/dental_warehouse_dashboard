import { z } from 'zod';
import { intSchema } from '@/core/api';
import { moneyPairSchema } from '@/core/money';

/** `GET /debts` → `data.summary` (docs/api_contract.md). The debtors list is read in Phase 7. */
export const debtsSummarySchema = z.object({
  debtors_count: intSchema,
  open_invoices: intSchema,
  overdue_invoices: intSchema,
  total_debt: moneyPairSchema,
  overdue_debt: moneyPairSchema,
});

export const debtsResponseSchema = z.object({ summary: debtsSummarySchema });

export type DebtsSummary = z.infer<typeof debtsSummarySchema>;
