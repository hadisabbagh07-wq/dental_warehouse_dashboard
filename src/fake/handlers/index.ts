import type { HttpHandler } from 'msw';
import { authHandlers } from './auth';
import { debtsHandlers } from './debts';

/**
 * MSW handlers, one file per feature (added slice by slice). Paths must match docs/api_contract.md
 * (checked by scripts/check-endpoints.mjs).
 */
export const handlers: HttpHandler[] = [...authHandlers, ...debtsHandlers];
