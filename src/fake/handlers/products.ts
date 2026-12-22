import { http, type HttpHandler } from 'msw';
import { type FakeProduct, isLowStock, productsDb } from '../db/products';
import { minorHalfUp, pairJson, usdToSyp } from '../money';
import { API, ok } from './envelope';
import { requireUser } from './session';

const RATE = 13_000n;
const pair = (usd: string) => {
  const usdCents = minorHalfUp(usd);
  return pairJson({ usd: usdCents, syp: usdToSyp(usdCents, RATE) });
};

/** `Product` (docs/api_contract.md §4, Postman v12); the super admin sees `prices.cost`. */
export function productJson(p: FakeProduct) {
  return {
    id: p.id,
    name: p.name,
    product_code: p.product_code,
    manufacturer: p.manufacturer,
    barcode: p.barcode,
    description: p.description,
    image_url: p.image_url,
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
    const manufacturer = params.get('manufacturer')?.trim() ?? '';
    const categoryId = Number.parseInt(params.get('category_id') ?? '', 10);
    const categoryKey = params.get('category_key');
    const active = params.get('is_active'); // fake-only until BF-11
    let list = [...productsDb.all()].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    if (params.get('low_stock') === '1') {
      list = list.filter(isLowStock).sort((a, b) => a.stock_quantity - b.stock_quantity);
    }
    if (search !== '') {
      list = list.filter((p) =>
        [p.name, p.product_code, p.barcode ?? '', p.manufacturer].some((field) => field.includes(search)),
      );
    }
    if (manufacturer !== '') list = list.filter((p) => p.manufacturer.includes(manufacturer));
    if (!Number.isNaN(categoryId)) {
      list = list.filter((p) => p.category.id === categoryId || p.category.parent?.id === categoryId);
    }
    if (categoryKey) {
      list = list.filter(
        (p) => (p.category.parent === null ? p.category.key : p.category.parent.key) === categoryKey,
      );
    }
    if (active === '1' || active === '0') list = list.filter((p) => p.is_active === (active === '1'));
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
