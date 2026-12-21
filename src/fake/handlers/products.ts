import { http, type HttpHandler } from 'msw';
import { type FakeProduct, fakeProducts, isLowStock } from '../db/products';
import { cents, pairJson, usdToSyp } from '../money';
import { API, ok } from './envelope';
import { requireUser } from './session';

const pair = (usd: string) => pairJson({ usd: cents(usd), syp: usdToSyp(cents(usd), 13_000n) });

/** `Product` (docs/api_contract.md §4, Postman v12); the super admin sees `prices.cost`. */
export function productJson(p: FakeProduct) {
  return {
    id: p.id,
    name: p.name,
    product_code: p.product_code,
    manufacturer: p.manufacturer,
    barcode: p.barcode,
    description: null,
    image_url: null,
    category: p.category,
    prices: { first: pair(p.prices.first), second: pair(p.prices.second), cost: pair(p.prices.cost) },
    stock_quantity: p.stock_quantity,
    min_stock_alert: p.min_stock_alert,
    is_low_stock: isLowStock(p),
    is_active: p.is_active,
    created_at: p.created_at,
  };
}

export const productsHandlers: HttpHandler[] = [
  http.get(`${API}/products`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    const params = new URL(request.url).searchParams;
    const perPage = Number.parseInt(params.get('per_page') ?? '15', 10);
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    const search = params.get('search')?.trim() ?? '';
    let list = [...fakeProducts];
    if (params.get('low_stock') === '1') {
      list = list.filter(isLowStock).sort((a, b) => a.stock_quantity - b.stock_quantity);
    }
    if (search !== '') {
      list = list.filter((p) => p.name.includes(search) || p.product_code.includes(search));
    }
    return ok({
      items: list.slice((page - 1) * perPage, page * perPage).map(productJson),
      pagination: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(list.length / perPage)),
        per_page: perPage,
        total: list.length,
      },
    });
  }),
];
