import { http, type HttpHandler } from 'msw';
import { toIsoDate } from '@/core/dates';
import { exchangeRatesDb } from '../db/exchange-rates';
import { reportsDb, type SeriesGroup } from '../db/reports';
import { raw } from '../money';
import { API, fail, ok } from './envelope';
import { requireUser } from './session';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function range(params: URLSearchParams, today: string) {
  const from = params.get('from') ?? `${today.slice(0, 7)}-01`;
  const to = params.get('to') ?? today;
  return DATE.test(from) && DATE.test(to) && from <= to ? { from, to } : null;
}

const badRange = () =>
  fail(422, 'validation_failed', 'نطاق التاريخ غير صالح.', { from: ['نطاق التاريخ غير صالح.'] });

export const reportsHandlers: HttpHandler[] = [
  http.get(`${API}/reports/dashboard`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const today = toIsoDate(new Date());
    const period = range(new URL(request.url).searchParams, today);
    if (!period) return badRange();
    const rate = exchangeRatesDb.current();
    return ok({
      exchange_rate: { usd_to_syp: raw(rate.usd_to_syp), set_at: rate.created_at, set_by: rate.set_by },
      today: reportsDb.row(today, today, today),
      period: { ...reportsDb.row(period.from, period.to, today), ...period },
      low_stock: [],
    });
  }),

  // `group=week|month` is fake-only until BF-07.
  http.get(`${API}/reports/sales-series`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const today = toIsoDate(new Date());
    const period = range(params, today);
    if (!period) return badRange();
    const group = (params.get('group') ?? 'day') as SeriesGroup;
    if (!['day', 'week', 'month'].includes(group)) {
      return fail(422, 'validation_failed', 'قيمة التجميع غير صالحة.', {
        group: ['قيمة التجميع غير صالحة.'],
      });
    }
    return ok(reportsDb.series(period.from, period.to, group, today));
  }),
];
