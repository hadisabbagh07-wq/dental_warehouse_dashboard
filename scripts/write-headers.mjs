#!/usr/bin/env node
// Writes dist/_headers for the production deploy (docs/deployment.md). Run after `npm run build`
// with the same VITE_API_BASE_URL the build used; PROD_IMAGE_ORIGINS (optional) adds image hosts.
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { headersFile } from './lib/headers-rules.mjs';
import { ROOT } from './lib/files.mjs';

const dist = join(ROOT, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('✖ headers: dist/ is missing, run the production build first');
  process.exit(1);
}
const base = process.env.VITE_API_BASE_URL ?? '';
try {
  writeFileSync(join(dist, '_headers'), headersFile(base, process.env.PROD_IMAGE_ORIGINS ?? ''));
} catch (error) {
  console.error(`✖ headers: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
console.log('✔ headers: dist/_headers written');
