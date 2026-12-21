import { http, type HttpHandler } from 'msw';
import { fakeDebtors, fakeDebtsSummary } from '../db/debts';
import { API, ok } from './envelope';
import { requireUser } from './session';

function paged<T>(items: readonly T[], params: URLSearchParams) {
  const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
  const page = Number.parseInt(params.get('page') ?? '1', 10);
  return {
    items: items.slice((page - 1) * perPage, page * perPage),
    pagination: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(items.length / perPage)),
      per_page: perPage,
      total: items.length,
    },
  };
}

export const debtsHandlers: HttpHandler[] = [
  // `summary.aging` is fake-only until BF-22.
  http.get(`${API}/debts`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const perPage = Number.parseInt(new URL(request.url).searchParams.get('per_page') ?? '15', 10);
    return ok({
      summary: fakeDebtsSummary,
      debtors: {
        items: [],
        pagination: { current_page: 1, last_page: 1, per_page: perPage, total: 0 },
      },
    });
  }),

  // Largest remaining debt first (like the API sample).
  http.get(`${API}/reports/debtors`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return ok(paged(fakeDebtors, new URL(request.url).searchParams));
  }),
];
