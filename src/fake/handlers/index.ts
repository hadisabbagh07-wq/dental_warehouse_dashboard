import type { HttpHandler } from 'msw';

/**
 * MSW handlers, one file per feature (added slice by slice). Paths must match docs/api_contract.md
 * (checked by scripts/check-endpoints.mjs).
 */
export const handlers: HttpHandler[] = [];
