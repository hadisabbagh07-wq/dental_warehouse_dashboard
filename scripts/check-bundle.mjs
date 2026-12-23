#!/usr/bin/env node
// The production bundle must not contain the gallery, MSW or fake data (ADR-0004), nor link source maps.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { listFiles, read, rel, report, ROOT } from './lib/files.mjs';

const dist = join(ROOT, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('✖ bundle: dist/ is missing, run the production build first');
  process.exit(1);
}

const FORBIDDEN = [
  ['__FAKE_DB__', 'fake API marker'],
  ['__GALLERY__', 'gallery marker'],
  ['mockServiceWorker', 'MSW worker reference'],
  ['[MSW]', 'MSW runtime'],
];

const files = listFiles(dist, /\.(js|html|css|json|map)$/);
const problems = [];
if (existsSync(join(dist, 'mockServiceWorker.js'))) problems.push('dist/mockServiceWorker.js exists');
for (const file of files) {
  const text = read(file);
  for (const [needle, label] of FORBIDDEN) {
    if (text.includes(needle)) problems.push(`${rel(file)} contains ${label} ("${needle}")`);
  }
  // Source maps are hidden (vite build.sourcemap = 'hidden'): no file may point to one.
  if (/\.(js|css)$/.test(file) && text.includes('sourceMappingURL=')) {
    problems.push(`${rel(file)} links a source map (sourceMappingURL)`);
  }
}

process.exit(report('production bundle', problems, `${files.length} files, no gallery / fake / MSW code`));
