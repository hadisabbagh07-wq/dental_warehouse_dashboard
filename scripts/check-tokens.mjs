#!/usr/bin/env node
// No raw design values or physical directions outside the token files (CLAUDE.md, Design system).
import { join } from 'node:path';
import { listFiles, read, rel, report, ROOT, stringLiterals } from './lib/files.mjs';
import { checkSource } from './lib/token-rules.mjs';

const EXEMPT = new Set(['src/core/tokens/tokens.css', 'src/index.css']);
const files = listFiles(join(ROOT, 'src'), /\.([cm]?jsx?|tsx?|s?css)$/).filter(
  (file) => !EXEMPT.has(rel(file)) && !/\.test\.[cm]?[jt]sx?$/.test(file),
);

const problems = files.flatMap((file) => {
  const source = read(file);
  return checkSource(rel(file), source, stringLiterals(source));
});

process.exit(report('design tokens', problems, `${files.length} files use tokens only`));
