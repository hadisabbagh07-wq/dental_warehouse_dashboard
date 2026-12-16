import { describe, expect, it } from 'vitest';
import { documentedPaths, normalizePath } from '../../scripts/lib/endpoint-rules.mjs';
import { stringLiterals } from '../../scripts/lib/files.mjs';
import {
  checkClassToken,
  checkSource,
  classTokens,
  cssAtRules,
  cssDeclarations,
} from '../../scripts/lib/token-rules.mjs';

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
    'gap-x-4',
    'gap-y-2',
    'space-y-3',
    'md:hover:gap-x-6',
    'space-x-reverse',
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
    ['gap-x-7', 'scale'],
    ['bg-[url(https://x.test/a.png)]', 'arbitrary with a colon'],
    ['hover:[mask-type:luminance]', 'arbitrary property'],
  ])('rejects %s (%s)', (token) => {
    expect(checkClassToken(token)).not.toEqual([]);
  });

  it('flags raw values and inline styles in TSX', () => {
    const source = `const a = 'text-ink';\nconst b = '#111827';\n<div style={{ width: 10 }} />\nconst c = 'width: 13px';\nconst d = 'rgb(0 0 0)';`;
    const problems = checkSource('src/features/x/a.tsx', source, stringLiterals(source));
    expect(problems).toHaveLength(4);
  });

  it('does not mistake CSS id selectors for hex colours', () => {
    const css =
      '#bad-form { display: grid; }\n#cafe_1 { gap: 0; }\n.x { color: #abc; }\n#add, #bad { display: block; }';
    expect(checkSource('src/features/x/a.css', css, [])).toEqual(['src/features/x/a.css:3 raw hex colour']);
  });

  it('flags float and clear with physical values in CSS', () => {
    const css = '.a { float: left; }\n.b { clear: right; }\n.c { float: inline-start; }';
    expect(checkSource('src/features/x/a.css', css, [])).toHaveLength(2);
  });

  it('reports correct line numbers', () => {
    expect(stringLiterals("const a = 'x';\n\nconst b = 'y';").map((l) => l.line)).toEqual([1, 3]);
  });

  it('reads template literals with line continuations', () => {
    const source = 'const a = `p-4 \\\n ml-2`;\nconst b = `text-ink`;';
    expect(stringLiterals(source).map((l) => l.value)).toEqual(['p-4 \\\n ml-2', 'text-ink']);
  });

  it('flags physical properties and raw values in CSS', () => {
    const css =
      '.a { margin-left: 4px; }\n.b { color: #fff; }\n.c { text-align: right; }\n.d { inset-inline-start: 0; }';
    expect(checkSource('src/features/x/a.css', css, [])).toHaveLength(4);
  });
});

describe('check-tokens template literals and multi-line CSS', () => {
  it('keeps the static parts of tokens glued to template expressions', () => {
    expect(classTokens('p-4 ml-${gap} ${a}text-left gap-${x}')).toEqual(['p-4', 'ml-', 'text-left', 'gap-']);
  });

  it('cuts template expressions with nested braces', () => {
    expect(classTokens('${fn({ a: { b: 1 } })}text-left p-4')).toEqual(['text-left', 'p-4']);
  });

  it('flags physical classes next to template expressions', () => {
    const source = 'const a = `ml-${size} ${cls}text-right ms-${size}`;';
    expect(checkSource('src/features/x/a.tsx', source, stringLiterals(source))).toHaveLength(2);
  });

  it('reads CSS declarations that span several lines, with their start line', () => {
    const css =
      '.a {\n  box-shadow:\n    0 0 0 1px\n    #fff;\n}\n/* color: #000; */\n.b { margin-right: 0; }';
    expect(cssDeclarations(css).map((d) => [d.prop, d.line])).toEqual([
      ['box-shadow', 2],
      ['margin-right', 7],
    ]);
    expect(checkSource('src/features/x/a.css', css, [])).toEqual([
      'src/features/x/a.css:2 raw hex colour',
      'src/features/x/a.css:2 raw px value',
      'src/features/x/a.css:7 physical CSS property "margin-right"',
    ]);
  });
});

describe('check-tokens edge cases (review round 4)', () => {
  it('reads @media conditions as breakpoints, not as declarations', () => {
    const css = '@media (min-width: 768px) {\n  .a { gap: 0; }\n}';
    expect(cssDeclarations(css).map((d) => d.prop)).toEqual(['gap']);
    expect(cssAtRules(css)).toEqual([{ prelude: '@media (min-width: 768px) ', line: 1 }]);
    expect(checkSource('src/features/x/a.css', css, [])).toEqual([
      'src/features/x/a.css:1 raw px breakpoint (use the tablet/desktop breakpoint tokens)',
    ]);
  });

  it('checks classes in @apply', () => {
    const css = '.a {\n  @apply ms-2 ml-2 p-7;\n}';
    expect(checkSource('src/features/x/a.css', css, [])).toHaveLength(2);
  });

  it.each(['scroll-m-7', 'scroll-pt-10', 'scroll-mx-0.5'])('rejects off-scale %s', (token) => {
    expect(checkClassToken(token)).not.toEqual([]);
  });

  it('accepts on-scale scroll spacing', () => {
    expect(checkClassToken('scroll-mt-4')).toEqual([]);
  });

  it('skips comments when reading string literals', () => {
    const source = "// don't 'p-4\nconst a = 'ml-2'; /* it's */ const b = \"x\";";
    expect(stringLiterals(source)).toEqual([
      { value: 'ml-2', line: 2 },
      { value: 'x', line: 2 },
    ]);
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
