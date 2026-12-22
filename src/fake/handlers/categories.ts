import { http, type HttpHandler } from 'msw';
import { MAIN_CATEGORIES, SUBCATEGORIES } from '../db/categories';
import { productsDb } from '../db/products';
import { API, ok } from './envelope';
import { requireUser } from './session';

const countIn = (id: number) =>
  productsDb.all().filter((p) => p.category.id === id || p.category.parent?.id === id).length;

const CREATED = '2026-06-01T08:00:00+00:00';

/** `GET /categories?tree=1` (docs/api_contract.md §3, Postman v12): main categories + subcategories. */
export const categoriesHandlers: HttpHandler[] = [
  http.get(`${API}/categories`, ({ request }) => {
    const denied = requireUser(request);
    if (denied) return denied;
    return ok(
      Object.values(MAIN_CATEGORIES).map((main, index) => ({
        id: main.id,
        key: main.key,
        name: main.name,
        type: 'category',
        parent_id: null,
        description: null,
        sort_order: index + 1,
        is_active: true,
        products_count: countIn(main.id),
        subcategories: SUBCATEGORIES.filter((s) => s.parent.id === main.id).map((s, i) => ({
          id: s.id,
          key: null,
          name: s.name,
          type: 'subcategory',
          parent_id: main.id,
          description: null,
          sort_order: i,
          is_active: true,
          products_count: countIn(s.id),
          created_at: CREATED,
        })),
        created_at: CREATED,
      })),
    );
  }),
];
