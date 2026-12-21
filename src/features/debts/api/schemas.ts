import { z } from 'zod';
import { intSchema } from '@/core/api';
import { decimalSchema, moneyPairSchema } from '@/core/money';

/** `GET /debts` → `data.summary` (docs/api_contract.md). The debtors list is read in Phase 7. */
export const debtsSummarySchema = z.object({
  debtors_count: intSchema,
  open_invoices: intSchema,
  overdue_invoices: intSchema,
  total_debt: moneyPairSchema,
  overdue_debt: moneyPairSchema,
  /** Fake-only until BF-22: debt by age of the invoice, with the server's share of the total. */
  aging: z
    .array(
      z.object({
        bucket: z.enum(['lt30', '30to60', 'gt60']),
        amount: moneyPairSchema,
        customers_count: intSchema,
        share_percent: decimalSchema,
      }),
    )
    .optional(),
});

export const debtsResponseSchema = z.object({ summary: debtsSummarySchema });

/** `GET /reports/debtors` (paged). `type_label` is fake-only until handoff [10] + BF-16. */
export const debtorsPageSchema = z.object({
  items: z.array(
    z.object({
      customer: z.object({
        id: intSchema,
        name: z.string(),
        type_label: z.string().optional(),
      }),
      open_invoices: intSchema,
      remaining: moneyPairSchema,
      /** Zone-less `2026-11-16 11:15:00` today (BF-13); core/dates reads both forms. */
      oldest_invoice_at: z.string().nullable(),
    }),
  ),
  pagination: z.object({ total: intSchema }),
});

export type DebtorsPage = z.infer<typeof debtorsPageSchema>;
export type DebtsSummary = z.infer<typeof debtsSummarySchema>;
