import { http, type HttpHandler } from 'msw';
import { toIsoDate } from '@/core/dates';
import { exchangeRatesDb } from '../db/exchange-rates';
import { fakeProducts } from '../db/products';
import { reportsDb, type SeriesGroup } from '../db/reports';
import { cents, raw, toAmount } from '../money';
import { productJson } from './products';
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
    const atStart = exchangeRatesDb.at(`${period.from}T00:00:00+03:00`);
    return ok({
      exchange_rate: {
        usd_to_syp: raw(rate.usd_to_syp),
        set_at: rate.created_at,
        set_by: rate.set_by.name, // v12: the name only
        // Fake-only until BF-09: change since the start of the period.
        change: atStart ? raw(toAmount(cents(rate.usd_to_syp) - cents(atStart.usd_to_syp))) : null,
      },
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

  http.get(`${API}/reports/top-products`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const today = toIsoDate(new Date());
    const period = range(params, today);
    if (!period) return badRange();
    const sort = params.get('sort') === 'quantity' ? 'quantity' : 'profit';
    const limit = Number.parseInt(params.get('limit') ?? '10', 10);
    const products = fakeProducts.map((p) => ({
      id: p.id,
      name: p.name,
      firstUsdCents: cents(p.prices.first),
      costUsdCents: cents(p.prices.cost),
    }));
    return ok(reportsDb.topProducts(products, { ...period, today }, sort, limit));
  }),

  // `share_percent` (BF-05) and `price_edits_count` (BF-06) are fake-only.
  http.get(`${API}/reports/sellers`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const today = toIsoDate(new Date());
    const period = range(new URL(request.url).searchParams, today);
    if (!period) return badRange();
    return ok(reportsDb.sellers(period.from, period.to, today));
  }),

  http.get(`${API}/reports/customers`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const today = toIsoDate(new Date());
    const period = range(params, today);
    if (!period) return badRange();
    const limit = Number.parseInt(params.get('limit') ?? '10', 10);
    return ok(reportsDb.customers(period.from, period.to, today, limit));
  }),

  // Fake-only until BF-41: sales per main category key.
  http.get(`${API}/reports/categories`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const today = toIsoDate(new Date());
    const period = range(new URL(request.url).searchParams, today);
    if (!period) return badRange();
    return ok(reportsDb.categories(period.from, period.to, today));
  }),

  // Fake-only until BF-21.
  http.get(`${API}/reports/stagnant-products`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const days = Number.parseInt(params.get('days') ?? '60', 10);
    const limit = Number.parseInt(params.get('limit') ?? '10', 10);
    const cutoff = Date.now() - days * 86_400_000;
    const stagnant = fakeProducts
      .filter((p) => p.last_sold_at === null || Date.parse(p.last_sold_at) < cutoff)
      .sort((a, b) =>
        // Oldest sale first; never-sold products last (Option B order).
        a.last_sold_at === null
          ? 1
          : b.last_sold_at === null
            ? -1
            : a.last_sold_at.localeCompare(b.last_sold_at),
      )
      .slice(0, limit)
      .map((p) => ({
        product: productJson(p),
        stock_quantity: p.stock_quantity,
        last_sold_at: p.last_sold_at,
      }));
    return ok(stagnant);
  }),
];
