import type { DebtorsPage, DebtsSummary } from '../api/schemas';

export interface DebtsRepo {
  /** Totals and counts of open debts (sidebar badge, Debts page header). */
  summary(signal?: AbortSignal): Promise<DebtsSummary>;
  /** First page of debtors, largest debt first ("أكبر المدينين"). */
  topDebtors(limit: number, signal?: AbortSignal): Promise<DebtorsPage>;
}
