#!/usr/bin/env node
// Every endpoint path used in code must be written in docs/api_contract.md.
import { join } from 'node:path';
import { documentedPaths, normalizePath } from './lib/endpoint-rules.mjs';
import { listFiles, read, rel, report, ROOT, stringLiterals } from './lib/files.mjs';

const contract = read(join(ROOT, 'docs/api_contract.md'));
const documented = documentedPaths(contract);

const sources = [
  ...listFiles(join(ROOT, 'src/features'), /\.tsx?$/).filter((f) => /\/api\//.test(f)),
  ...listFiles(join(ROOT, 'src/fake/handlers'), /\.tsx?$/),
].filter((f) => !/\.test\.tsx?$/.test(f));

const problems = [];
let checked = 0;
for (const file of sources) {
  for (const { value, line } of stringLiterals(read(file))) {
    // API paths: leading slash, lowercase segment. `${API}/x` prefixes are stripped first.
    const candidate = value.replace(/^\$\{[^}]+\}/, '');
    if (!/^\/[a-z][a-z0-9-]*(\/|$|\?)/.test(candidate)) continue;
    checked += 1;
    const path = normalizePath(candidate);
    if (!documented.has(path))
      problems.push(`${rel(file)}:${line} "${candidate}" is not in docs/api_contract.md`);
  }
}

process.exit(
  report(
    'endpoint contract',
    problems,
    `${checked} path(s) in code, ${documented.size} documented endpoints`,
  ),
);
