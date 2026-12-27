import { describe, expect, it } from 'vitest';
import {
  apiOrigin,
  contentSecurityPolicy,
  headersFile,
  imageOrigins,
} from '../../scripts/lib/headers-rules.mjs';

const API = 'https://api.example.test/api/v1';

describe('deploy headers (docs/deployment.md)', () => {
  it('takes the origin of the API base URL', () => {
    expect(apiOrigin(API)).toBe('https://api.example.test');
    expect(apiOrigin('https://api.example.test:8443/api/v1/')).toBe('https://api.example.test:8443');
  });

  it.each(['', 'not a url', 'http://api.example.test/api/v1'])('refuses %j', (base) => {
    expect(() => apiOrigin(base)).toThrow(/VITE_API_BASE_URL/);
  });

  it('allows scripts only from the page origin and calls only to the API', () => {
    const csp = contentSecurityPolicy(API);
    expect(csp).toContain("script-src 'self';");
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    expect(csp).toContain("connect-src 'self' https://api.example.test;");
    expect(csp).toContain("img-src 'self' data: blob: https://api.example.test;");
    expect(csp).toContain("font-src 'self' data:;");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('/api/v1');
  });

  it('adds extra image origins (storage bucket) to img-src only, without duplicates', () => {
    const csp = contentSecurityPolicy(API, 'https://cdn.example.test, https://api.example.test');
    expect(csp).toContain("img-src 'self' data: blob: https://api.example.test https://cdn.example.test;");
    expect(csp).toContain("connect-src 'self' https://api.example.test;");
    expect(imageOrigins('')).toEqual([]);
    expect(imageOrigins('https://a.example.test/ https://b.example.test')).toEqual([
      'https://a.example.test',
      'https://b.example.test',
    ]);
  });

  it.each(['http://cdn.example.test', 'https://cdn.example.test/images', 'cdn'])(
    'refuses the image origin %j',
    (entry) => {
      expect(() => imageOrigins(entry)).toThrow(/PROD_IMAGE_ORIGINS/);
    },
  );

  it('writes one rule for every page and one for the hashed assets', () => {
    const lines = headersFile(API).split('\n');
    expect(lines.filter((line) => !line.startsWith(' ') && line !== '')).toEqual(['/*', '/assets/*']);
    expect(lines).toContain('  Strict-Transport-Security: max-age=31536000');
    expect(lines).toContain('  X-Content-Type-Options: nosniff');
    expect(lines).toContain('  Referrer-Policy: no-referrer');
    expect(lines).toContain('  Cache-Control: public, max-age=31536000, immutable');
    // Cache-Control only on /assets/*: a header set by two rules is joined, which would break it.
    expect(lines.filter((line) => line.includes('Cache-Control'))).toHaveLength(1);
  });
});
