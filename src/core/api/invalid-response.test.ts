import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { invalidResponseLog, zodIssuePaths } from './invalid-response';

const schema = z.object({ manufacturer: z.string(), prices: z.object({ first: z.string() }) });

describe('invalid response diagnostics', () => {
  it('lists the broken field paths and the kind of problem, without values', () => {
    const result = schema.safeParse({ manufacturer: null, prices: { first: 12 } });
    if (result.success) throw new Error('expected a failure');
    expect(zodIssuePaths(result.error)).toEqual([
      'manufacturer (invalid_type)',
      'prices.first (invalid_type)',
    ]);
  });

  it('names the root when the whole value is wrong', () => {
    const result = schema.safeParse('nope');
    if (result.success) throw new Error('expected a failure');
    expect(zodIssuePaths(result.error)).toEqual(['(root) (invalid_type)']);
  });

  it('writes one line with the method and the path without its query', () => {
    const result = schema.safeParse({ manufacturer: null, prices: { first: 'x' } });
    if (result.success) throw new Error('expected a failure');
    expect(invalidResponseLog('get', '/products?search=secret', result.error)).toBe(
      'API: unexpected response for GET /products: manufacturer (invalid_type)',
    );
    expect(invalidResponseLog(undefined, undefined, result.error)).toBe(
      'API: unexpected response for GET : manufacturer (invalid_type)',
    );
  });
});
