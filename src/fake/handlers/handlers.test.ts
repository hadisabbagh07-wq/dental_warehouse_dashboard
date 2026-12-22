import { getResponse, isPassthroughResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { browserPassthroughGuard } from './browser-guard';
import { handlers } from './index';

const browser = [browserPassthroughGuard, ...handlers];

describe('fake API in the browser', () => {
  it('lets page loads and dev-server modules through (same paths as the API in dev)', async () => {
    const page = await getResponse(
      browser,
      new Request('http://localhost:5173/products', { headers: { Accept: 'text/html' } }),
    );
    const module = await getResponse(
      browser,
      new Request('http://localhost:5173/src/features/products/copy.ts', { headers: { Accept: '*/*' } }),
    );
    expect(page && isPassthroughResponse(page)).toBe(true);
    expect(module && isPassthroughResponse(module)).toBe(true);
  });

  it('answers the API client (it asks for JSON)', async () => {
    const response = await getResponse(
      browser,
      new Request('http://localhost:5173/products', { headers: { Accept: 'application/json' } }),
    );
    expect(response?.status).toBe(401);
  });
});
