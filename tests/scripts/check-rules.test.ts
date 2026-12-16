import { describe, expect, it } from 'vitest';
import { documentedPaths, normalizePath } from '../../scripts/lib/endpoint-rules.mjs';
import { stringLiterals } from '../../scripts/lib/files.mjs';
import { checkClassToken, checkSource } from '../../scripts/lib/token-rules.mjs';

describe('check-tokens rules', () => {
  it.each([
    'ms-2',
    'pe-4',
    'hover:bg-primary-hover',
    'gap-6',
    'p-8',
    'start-0',
    'text-start',
    'rounded-card',
    '-mt-1',
    'px-shell',
  ])('accepts %s', (token) => {
    expect(checkClassToken(token)).toEqual([]);
  });

  it.each([
    ['ml-2', 'physical'],
    ['pr-4', 'physical'],
    ['md:left-0', 'physical'],
    ['text-right', 'physical'],
    ['rounded-l-lg', 'physical'],
    ['border-r', 'physical'],
    ['p-[13px]', 'arbitrary'],
    ['text-[#fff]', 'arbitrary'],
    ['p-7', 'scale'],
    ['gap-10', 'scale'],
    ['mt-0.5', 'scale'],
  ])('rejects %s (%s)', (token) => {
    expect(checkClassToken(token)).not.toEqual([]);
  });

  it('flags raw values and inline styles in TSX', () => {
    const source = `const a = 'text-ink';\nconst b = '#111827';\n<div style={{ width: 10 }} />\nconst c = 'width: 13px';\nconst d = 'rgb(0 0 0)';`;
    const problems = checkSource('src/features/x/a.tsx', source, stringLiterals(source));
    expect(problems).toHaveLength(4);
  });

  it('flags physical properties and raw values in CSS', () => {
    const css =
      '.a { margin-left: 4px; }\n.b { color: #fff; }\n.c { text-align: right; }\n.d { inset-inline-start: 0; }';
    expect(checkSource('src/features/x/a.css', css, [])).toHaveLength(4);
  });
});

describe('check-endpoints rules', () => {
  it.each([
    ['/products/{id}', '/products/{}'],
    ['/products/:id/stock', '/products/{}/stock'],
    ['/invoices/${id}/returns', '/invoices/{}/returns'],
    ['/products?low_stock=1', '/products'],
    ['/reports/dashboard/', '/reports/dashboard'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizePath(input)).toBe(expected);
  });

  it('reads documented endpoints but not the "not used" section', () => {
    const contract = [
      '## 4. Products',
      '### `GET /products/{id}` [real]',
      '## 10. Not used by the dashboard (mobile app only)',
      '`POST /invoices/draft`',
      '## 11. Map',
      '`GET /reports/dashboard` x',
    ].join('\n');
    expect([...documentedPaths(contract)].sort()).toEqual(['/products/{}', '/reports/dashboard']);
  });
});
