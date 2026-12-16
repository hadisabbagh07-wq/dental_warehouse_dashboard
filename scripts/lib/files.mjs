import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

// import.meta.dirname is a decoded file path (spaces / non-ASCII safe). Under Vitest's jsdom it is
// undefined; tests only use the pure helpers, and the scripts always run from the repo root.
export const ROOT = import.meta.dirname ? resolve(import.meta.dirname, '../..') : process.cwd();

/** Recursively lists files under `dir` whose name matches `pattern`. */
export function listFiles(dir, pattern) {
  let out = [];
  let entries;
  try {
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
    if (stats.isDirectory()) out = out.concat(listFiles(full, pattern));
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

/** String and template-literal contents of a source file, with their line numbers. */
export function stringLiterals(source) {
  const out = [];
  // `\\[\s\S]` also accepts an escaped newline (line continuation) inside any literal.
  // Comments are matched first and skipped, so an apostrophe in `// don't` opens no string.
  const re =
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'((?:[^'\\\n]|\\[\s\S])*)'|"((?:[^"\\\n]|\\[\s\S])*)"|`((?:[^`\\]|\\[\s\S])*)`/g;
  let match;
  let line = 1;
  let scanned = 0;
  while ((match = re.exec(source)) !== null) {
    if (match[1] === undefined && match[2] === undefined && match[3] === undefined) continue; // comment
    const value = match[1] ?? match[2] ?? match[3] ?? '';
    // Count newlines incrementally (linear in file size).
    for (let i = scanned; i < match.index; i += 1) if (source.charCodeAt(i) === 10) line += 1;
    scanned = match.index;
    out.push({ value, line });
  }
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
