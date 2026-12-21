import { http, type HttpHandler } from 'msw';
import { exchangeRatesDb, type FakeExchangeRate } from '../db/exchange-rates';
import { authDb } from '../db/users';
import { raw } from '../money';
import { API, bearerToken, fail, ok } from './envelope';
import { requireUser } from './session';

const rateJson = (rate: FakeExchangeRate) => ({ ...rate, usd_to_syp: raw(rate.usd_to_syp) });

/** The usd_to_syp text exactly as sent (JSON number or numeric string), or null. */
function rateText(body: string): string | null {
  const match = /"usd_to_syp"\s*:\s*"?(\d+(?:\.\d+)?)"?/.exec(body);
  return match?.[1] ?? null;
}

export const exchangeRatesHandlers: HttpHandler[] = [
  http.get(`${API}/exchange-rates/current`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return ok({ usd_to_syp: raw(exchangeRatesDb.current().usd_to_syp), currency: 'SYP' });
  }),

  http.get(`${API}/exchange-rates`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const perPage = Number.parseInt(params.get('per_page') ?? '10', 10);
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    const all = exchangeRatesDb.list();
    return ok({
      items: all.slice((page - 1) * perPage, page * perPage).map(rateJson),
      pagination: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(all.length / perPage)),
        per_page: perPage,
        total: all.length,
      },
    });
  }),

  http.post(`${API}/exchange-rates`, async ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const text = rateText(await request.text());
    if (text === null || /^0+(\.0+)?$/.test(text)) {
      return fail(422, 'validation_failed', 'سعر الصرف يجب أن يكون رقماً أكبر من صفر.', {
        usd_to_syp: ['سعر الصرف يجب أن يكون رقماً أكبر من صفر.'],
      });
    }
    const user = authDb.userForToken(bearerToken(request));
    const rate = exchangeRatesDb.add(text, { id: user?.id ?? 0, name: user?.name ?? '' }, new Date());
    return ok(rateJson(rate), 'تم تحديث سعر الصرف وأعيد تسعير المنتجات والمسودات المفتوحة.', 201);
  }),
];
