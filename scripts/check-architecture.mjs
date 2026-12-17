#!/usr/bin/env node
// Import boundaries (CLAUDE.md, Architecture).
import { join } from 'node:path';
import { checkImports } from './lib/architecture-rules.mjs';
import { listFiles, read, rel, report, ROOT } from './lib/files.mjs';

const files = listFiles(join(ROOT, 'src'), /\.[cm]?[jt]sx?$/).map((file) => ({
  path: rel(file),
  source: read(file),
}));
const problems = files.flatMap(({ path, source }) => checkImports(path, source));

process.exit(report('architecture', problems, `${files.length} files respect import boundaries`));
