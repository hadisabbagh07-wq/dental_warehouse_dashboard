import { http, type HttpHandler } from 'msw';
import { daysSince, toIsoDate } from '@/core/dates';
import { exchangeRatesDb } from '../db/exchange-rates';
import { servesV15 } from '../v15';
import { fakeProducts } from '../db/products';
import { reportsDb, type SeriesGroup } from '../db/reports';
import { pairOf } from '../ledger';
import { cents, pairJson, raw, toAmount } from '../money';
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
    // v15 `change_30d`: the current rate minus the rate in effect 30 days ago (null if none then).
    const monthAgo = exchangeRatesDb.at(new Date(Date.now() - 30 * 86_400_000).toISOString());
    return ok({
      exchange_rate: {
        usd_to_syp: raw(rate.usd_to_syp),
        set_at: rate.created_at,
        set_by: rate.set_by.name, // v12: the name only
        ...(servesV15()
          ? {
              change_30d: monthAgo
                ? raw(toAmount(cents(rate.usd_to_syp) - cents(monthAgo.usd_to_syp)))
                : null,
            }
          : {}),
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

  http.get(`${API}/reports/price-edits`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const today = toIsoDate(new Date());
    const period = range(new URL(request.url).searchParams, today);
    if (!period) return badRange();
    return ok(reportsDb.priceEdits(period.from, period.to, today));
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

  // v14 shape (BF-21 done): paged, `days` (default 60) and `per_page`.
  http.get(`${API}/reports/stagnant-products`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const days = Number.parseInt(params.get('days') ?? '60', 10);
    const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
    const now = Date.now();
    const cutoff = now - days * 86_400_000;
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
      .map((p) => {
        const json = productJson(p);
        return {
          product_id: p.id,
          name: p.name,
          product_code: p.product_code,
          category_key: json.category_key,
          stock_quantity: p.stock_quantity,
          stock_value: pairJson(pairOf(cents(p.prices.cost) * BigInt(p.stock_quantity))),
          cost_missing: json.cost_missing,
          last_sold_at: p.last_sold_at,
          // Calendar days in Damascus; never sold: counted from when the product was added (v14).
          days_without_sale: daysSince(p.last_sold_at ?? json.created_at, new Date(now)),
        };
      });
    return ok({
      items: stagnant.slice(0, perPage),
      pagination: {
        current_page: 1,
        last_page: Math.max(1, Math.ceil(stagnant.length / perPage)),
        per_page: perPage,
        total: stagnant.length,
      },
    });
  }),
];
