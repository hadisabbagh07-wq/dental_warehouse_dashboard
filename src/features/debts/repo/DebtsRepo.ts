import type { DebtsSummary } from '../api/schemas';

export interface DebtsRepo {
  /** Totals and counts of open debts (sidebar badge, Debts page header). */
  summary(signal?: AbortSignal): Promise<DebtsSummary>;
}
