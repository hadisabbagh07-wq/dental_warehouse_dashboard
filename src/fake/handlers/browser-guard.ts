import { http, passthrough } from 'msw';

/**
 * Browser only (the service worker sees every request of the page). Paths match any base URL
 * ('*'), and in dev the API shares the page origin: `/products` is both the products page and the
 * products endpoint, and `/products/:id` matches dev-server modules such as
 * `/src/features/products/copy.ts`. Only the API client asks for JSON (core/api), so anything
 * else goes to the network. Not used in tests, where an unhandled request must fail.
 */
export const browserPassthroughGuard = http.all('*', ({ request }) =>
  request.headers.get('Accept')?.includes('application/json') === true ? undefined : passthrough(),
);
