import { describe, expect, it, vi } from 'vitest';
import { JsonNumber, UnsupportedBrowserError, parseJsonExact, supportsJsonSource } from './exact-json';

describe('parseJsonExact', () => {
  it('wraps every number with its source text and keeps other values', () => {
    const parsed = parseJsonExact('{"a": 1.50, "b": [2, -3e2], "c": "x", "d": null, "e": true}') as Record<
      string,
      unknown
    >;
    expect(parsed['a']).toEqual(new JsonNumber('1.50'));
    expect(parsed['b']).toEqual([new JsonNumber('2'), new JsonNumber('-3e2')]);
    expect(parsed['c']).toBe('x');
    expect(parsed['d']).toBeNull();
    expect(parsed['e']).toBe(true);
  });

  it('JsonNumber is immutable', () => {
    expect(Object.isFrozen(new JsonNumber('1'))).toBe(true);
  });

  it('detects support', () => {
    expect(supportsJsonSource()).toBe(true);
  });

  it('fails loudly on runtimes without source text access', () => {
    const original = JSON.parse;
    vi.spyOn(JSON, 'parse').mockImplementation(
      (text: string, reviver?: (k: string, v: unknown) => unknown) =>
        original(text, reviver ? (k: string, v: unknown) => reviver(k, v) : undefined) as unknown,
    );
    expect(() => parseJsonExact('{"a": 1}')).toThrow(UnsupportedBrowserError);
    expect(supportsJsonSource()).toBe(false);
  });
});
