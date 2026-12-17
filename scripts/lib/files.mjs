import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

// import.meta.dirname is a decoded file path (spaces / non-ASCII safe). Under Vitest's jsdom it is
// undefined; tests only use the pure helpers, and the scripts always run from the repo root.
export const ROOT = import.meta.dirname ? resolve(import.meta.dirname, '../..') : process.cwd();

/**
 * Recursively lists files under `dir` whose name matches `pattern`. Each real directory is
 * walked once, so a symlink back to an ancestor neither loops nor duplicates paths.
 */
export function listFiles(dir, pattern, visited = new Set()) {
  let out = [];
  let entries;
  try {
    const real = realpathSync(dir);
    if (visited.has(real)) return out;
    visited.add(real);
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let stats;
    try {
      stats = statSync(full);
    } catch {
      continue; // broken symlink or file removed while scanning
    }
    if (stats.isDirectory()) out = out.concat(listFiles(full, pattern, visited));
    else if (pattern.test(name)) out.push(full);
  }
  return out;
}

export function rel(path) {
  return relative(ROOT, path).split(sep).join('/');
}

export function read(path) {
  return readFileSync(path, 'utf8');
}

const REGEX_KEYWORDS = new Set([
  'return',
  'typeof',
  'case',
  'do',
  'else',
  'in',
  'of',
  'yield',
  'await',
  'void',
  'delete',
  'throw',
]);

/**
 * String and template-literal contents of a source file, with the line each starts on.
 * A small scanner, not a regex: comments are skipped, escapes (incl. line continuations) are
 * kept, and template literals track `${…}` nesting, so a backtick or string inside a
 * substitution is read as its own literal and the scan never goes out of sync.
 * A template literal's value keeps its `${…}` text (classTokens cuts it out).
 * Regular-expression literals are skipped (told from division by what precedes them).
 */
export function stringLiterals(source) {
  const out = [];
  let i = 0;
  let line = 1;

  const advance = () => {
    if (source.charCodeAt(i) === 10) line += 1;
    i += 1;
  };

  /** Reads a '…' or "…" literal starting at the quote. */
  const readQuoted = (quote) => {
    const startLine = line;
    advance();
    const start = i;
    while (i < source.length && source[i] !== quote && source[i] !== '\n') {
      if (source[i] === '\\') {
        advance();
        if (source[i] === '\r' && source[i + 1] === '\n') advance(); // CRLF line continuation
      }
      advance();
    }
    out.push({ value: source.slice(start, i), line: startLine });
    advance();
  };

  /** Reads a template literal starting at the backtick; substitutions are scanned as code. */
  const readTemplate = () => {
    const startLine = line;
    advance();
    const start = i;
    while (i < source.length && source[i] !== '`') {
      if (source[i] === '\\') {
        advance();
        advance();
      } else if (source[i] === '$' && source[i + 1] === '{') {
        advance();
        advance();
        scanCode(true);
        advance(); // the closing }
      } else {
        advance();
      }
    }
    out.push({ value: source.slice(start, i), line: startLine });
    advance();
  };

  /** Scans code until the end, or until the `}` closing a substitution when `inSubstitution`. */
  /** Skips a regular-expression literal starting at the `/` (classes `[…]` may hold a `/`). */
  const skipRegex = () => {
    advance();
    let inClass = false;
    while (i < source.length && source[i] !== '\n') {
      const char = source[i];
      if (char === '\\') advance();
      else if (char === '[') inClass = true;
      else if (char === ']') inClass = false;
      else if (char === '/' && !inClass) break;
      advance();
    }
    advance();
  };

  /** Scans code until the end, or until the `}` closing a substitution when `inSubstitution`. */
  const scanCode = (inSubstitution) => {
    let depth = 0;
    // What came before, to tell a regex `/…/` from division: a regex follows an operator,
    // an opening bracket, the start, or a keyword such as `return`. `<` and `>` are left out
    // so JSX closing tags (`</div>`) are never read as a regex.
    let last = '';
    let beforeLast = '';
    let word = '';
    while (i < source.length) {
      const char = source[i];
      const next = source[i + 1];
      if (char === '/' && next === '/') {
        while (i < source.length && source[i] !== '\n') advance();
        continue;
      } else if (char === '/' && next === '*') {
        advance();
        advance();
        while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) advance();
        advance();
        advance();
        continue;
      } else if (/\s/.test(char)) {
        advance();
        continue;
      }
      // `i++ / 2` and `i-- / 2` are divisions: a postfix ++/-- ends an operand.
      const postfix = (last === '+' || last === '-') && beforeLast === last;
      if (
        char === '/' &&
        !postfix &&
        (last === '' || /[(,=:[!&|?{};+\-*%~^]/.test(last) || REGEX_KEYWORDS.has(word))
      ) {
        skipRegex();
        last = ')';
        word = '';
        continue;
      }
      if (char === "'" || char === '"') {
        readQuoted(char);
      } else if (char === '`') {
        readTemplate();
      } else if (char === '{') {
        depth += 1;
        advance();
      } else if (char === '}') {
        if (inSubstitution && depth === 0) return;
        depth -= 1;
        advance();
      } else {
        advance();
      }
      word = /[\w$]/.test(char) ? (/[\w$]/.test(last) ? word + char : char) : '';
      beforeLast = last;
      last = char;
    }
  };

  scanCode(false);
  out.sort((a, b) => a.line - b.line);
  return out;
}

export function report(name, problems, okMessage) {
  if (problems.length === 0) {
    console.log(`✔ ${name}: ${okMessage}`);
    return 0;
  }
  console.error(`✖ ${name}: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  return 1;
}
