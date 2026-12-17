import { http, type HttpHandler } from 'msw';
import { fakeDebtsSummary } from '../db/debts';
import { API, ok } from './envelope';
import { requireUser } from './session';

export const debtsHandlers: HttpHandler[] = [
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
];
