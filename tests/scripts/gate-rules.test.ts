import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkImports } from '../../scripts/lib/architecture-rules.mjs';
import { listFiles, stringLiterals } from '../../scripts/lib/files.mjs';
import { checkTestCount } from '../../scripts/lib/test-count-rules.mjs';
import {
  checkClassToken,
  checkSource,
  classTokens,
  cssDeclarations,
} from '../../scripts/lib/token-rules.mjs';

describe('check-architecture rules', () => {
  it.each([
    ["import { x } from '@/app';", 'core must not import src/app'],
    ["import '@/gallery';", 'core must not import src/gallery'],
    ["import { db } from '@/fake';", 'imports the fake API directly'],
  ])('flags a bare directory import from core: %s', (source, message) => {
    expect(checkImports('src/core/ui/x.ts', source).join('\n')).toContain(message);
  });

  it('lets app/ compose feature pages but keeps features apart', () => {
    const source = "import { P } from '@/features/a/pages/p';";
    expect(checkImports('src/app/router.tsx', source)).toEqual([]);
    expect(checkImports('src/features/b/x.ts', source)).toHaveLength(1);
  });
});

describe('check-test-count rules', () => {
  it('fails when the results have no passed-test count', () => {
    expect(checkTestCount({}, 10).problems).toEqual(['results has no numPassedTests count']);
  });

  it('passes at or above the floor and notes a raise', () => {
    expect(checkTestCount({ numPassedTests: 10 }, 10).problems).toEqual([]);
    expect(checkTestCount({ numPassedTests: 11 }, 10).notes).toHaveLength(1);
    expect(checkTestCount({ numPassedTests: 9 }, 10).problems).toHaveLength(1);
    expect(checkTestCount({ numPassedTests: 10, numTodoTests: 1 }, 10).problems).toHaveLength(1);
  });
});

describe('listFiles', () => {
  it('walks a symlink cycle once', () => {
    const root = mkdtempSync(join(tmpdir(), 'dw-list-'));
    mkdirSync(join(root, 'a'));
    writeFileSync(join(root, 'a', 'x.ts'), '');
    symlinkSync(root, join(root, 'a', 'loop'));
    expect(listFiles(root, /\.ts$/)).toEqual([join(root, 'a', 'x.ts')]);
  });
});

describe('stringLiterals scanner', () => {
  it('reads nested template literals and keeps later strings in sync', () => {
    const source = "const a = `p-4 ${cond ? `ml-2` : 'gap-2'} z`;\nconst b = 'text-ink'; // it's";
    expect(stringLiterals(source)).toEqual([
      { value: 'ml-2', line: 1 },
      { value: 'gap-2', line: 1 },
      { value: "p-4 ${cond ? `ml-2` : 'gap-2'} z", line: 1 },
      { value: 'text-ink', line: 2 },
    ]);
  });

  it('skips regex literals (with backticks or quotes) but not division or JSX closing tags', () => {
    const source =
      "const r = /a`b'/;\nconst x = 'ml-2';\nconst d = a / b / c; const y = 'p-4';\n" +
      'const j = <p>a</p>; const k = <b className="gap-2" />;';
    expect(stringLiterals(source).map((l) => l.value)).toEqual(['ml-2', 'p-4', 'gap-2']);
  });

  it('reads / after a postfix ++ or -- as division', () => {
    const source = "const a = i++ / 2; const b = 'ml-2'; const c = j-- / 2; const d = `p-4`;";
    expect(stringLiterals(source).map((l) => l.value)).toEqual(['ml-2', 'p-4']);
  });

  it('keeps CRLF line continuations inside quoted strings', () => {
    const source = "const a = 'x\\\r\ny'; const b = 'k';";
    expect(stringLiterals(source).map((l) => l.value)).toEqual(['x\\\r\ny', 'k']);
  });

  it('checks class names inside substitutions', () => {
    const source = 'const a = `p-4 ${cond ? `ml-2` : ``}`;';
    expect(checkSource('src/features/x/a.tsx', source, stringLiterals(source))).toHaveLength(1);
  });
});

describe('review round 8', () => {
  it('ignores braces inside strings in a template expression', () => {
    expect(classTokens("${open ? '{' : ''} ml-4 p-4")).toEqual(['ml-4', 'p-4']);
  });

  it('does not flag the bare words left/right, only the utilities', () => {
    expect(checkClassToken('right')).toEqual([]);
    expect(checkClassToken('left-0')).not.toEqual([]);
    expect(checkClassToken('-right-2')).not.toEqual([]);
  });

  it('skips whole-line // comments in SCSS', () => {
    const scss = '.a {\n  // note\n  margin-left: 0;\n}\n// note\n@media (min-width: 1px) {}';
    expect(checkSource('src/features/x/a.scss', scss, [])).toEqual([
      'src/features/x/a.scss:3 physical CSS property "margin-left"',
      'src/features/x/a.scss:6 raw px breakpoint (use the tablet/desktop breakpoint tokens)',
    ]);
  });
});

describe('CSS declarations need a block', () => {
  it('does not read selectors with pseudo-classes as declarations', () => {
    const css = '.right:hover { color: red; }\n.left:focus,\n.right:active {\n  gap: 0;\n}';
    expect(cssDeclarations(css).map((d) => d.prop)).toEqual(['color', 'gap']);
    expect(checkSource('src/features/x/a.css', css, [])).toEqual([]);
  });

  it('does not read an @ inside a value as an at-rule', () => {
    const css = '.logo { background: url(logo@2x.png) 0 0 / 10px 10px; }\n@media (min-width: 1px) {}';
    expect(checkSource('src/features/x/a.css', css, [])).toEqual([
      'src/features/x/a.css:1 raw px value',
      'src/features/x/a.css:2 raw px breakpoint (use the tablet/desktop breakpoint tokens)',
    ]);
  });

  it('checks .scss files as CSS', () => {
    expect(checkSource('src/features/x/a.scss', '.a { margin-left: 0; }', [])).toHaveLength(1);
  });
});
