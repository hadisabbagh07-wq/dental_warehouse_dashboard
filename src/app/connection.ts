import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { apiHost } from './env';

/**
 * No answer at all (offline, server down, wrong VITE_API_BASE_URL, or CORS blocked the request:
 * the browser hides which). A clear title and what to check, instead of a blank screen.
 */
export function connectionProblem(error: unknown): { title: string; body: string } | null {
  if (!isApiError(error) || error.kind !== 'network') return null;
  return { title: ar.api.networkTitle, body: ar.api.networkHelp(apiHost()) };
}
