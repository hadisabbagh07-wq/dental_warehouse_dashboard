import { HttpAuthRepo } from '@/features/auth/repo/HttpAuthRepo';
import { HttpDebtsRepo } from '@/features/debts/repo/HttpDebtsRepo';
import { apiClient } from './api';

/**
 * Repositories used by feature hooks. With `VITE_USE_FAKE_DATA=true` the same Http repos are
 * answered by MSW (ADR-0004), so there is one code path.
 */
export const repos = {
  auth: new HttpAuthRepo(apiClient),
  debts: new HttpDebtsRepo(apiClient),
};
