#!/usr/bin/env node
// Import boundaries (CLAUDE.md, Architecture).
import { join } from 'node:path';
import { listFiles, read, rel, report, ROOT } from './lib/files.mjs';

const PURE = ['src/core/money/', 'src/core/dates/', 'src/core/pricing/', 'src/core/permissions/'];
const files = listFiles(join(ROOT, 'src'), /\.tsx?$/).map((file) => ({
  path: rel(file),
  source: read(file),
}));
const problems = [];

function resolve(from, spec) {
  if (spec.startsWith('@/')) return `src/${spec.slice(2)}`;
  if (!spec.startsWith('.')) return null;
  const parts = from.split('/').slice(0, -1);
  for (const piece of spec.split('/')) {
    if (piece === '..') parts.pop();
    else if (piece !== '.') parts.push(piece);
  }
  return parts.join('/');
}

for (const { path, source } of files) {
  const isTest = /\.test\.tsx?$/.test(path);
  const ownFeature = /^src\/features\/([^/]+)\//.exec(path)?.[1];
  const imports = [
    // `import x from 'y'`, `export … from 'y'`, `import('y')` and side-effect `import 'y'`.
    ...source.matchAll(
      /(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm,
    ),
  ];
  for (const match of imports) {
    const spec = match[1] ?? match[2] ?? match[3] ?? '';
    const target = resolve(path, spec);

    if (PURE.some((dir) => path.startsWith(dir)) && /^(react|react-dom)(\/|$)/.test(spec)) {
      problems.push(`${path}: pure core module imports React ("${spec}")`);
    }
    if (target === null) continue;
    if (path.startsWith('src/core/') && /^src\/(features|app|fake|gallery)\//.test(target)) {
      problems.push(`${path}: core must not import ${target}`);
    }
    const other = /^src\/features\/([^/]+)\/(components|pages)(\/|$)/.exec(target);
    // app/ (router) may compose feature pages; only features are kept apart from each other.
    if (other && ownFeature !== undefined && other[1] !== ownFeature) {
      problems.push(`${path}: imports another feature's ${other[2]} (${target}); move shared code to core/`);
    }
    if (!isTest && /^src\/(features|core)\//.test(path) && /^src\/fake\//.test(target)) {
      problems.push(`${path}: imports the fake API directly; go through app/repos.ts`);
    }
  }
}

process.exit(report('architecture', problems, `${files.length} files respect import boundaries`));
