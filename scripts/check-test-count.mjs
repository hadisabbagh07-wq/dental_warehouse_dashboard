#!/usr/bin/env node
// The number of passing unit tests may only go up (tests/test-count-floor.txt).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { read, report, ROOT } from './lib/files.mjs';
import { checkTestCount } from './lib/test-count-rules.mjs';

const resultsPath = process.argv[2] ?? join(ROOT, 'coverage/vitest-results.json');
if (!existsSync(resultsPath)) {
  console.error(`✖ test count: ${resultsPath} is missing`);
  process.exit(1);
}
const results = JSON.parse(read(resultsPath));
const floor = Number.parseInt(read(join(ROOT, 'tests/test-count-floor.txt')).trim(), 10);
const { passed, problems, notes } = checkTestCount(results, floor, resultsPath);
for (const note of notes) console.log(`  note: ${note}`);

process.exit(report('test count', problems, `${passed} passing tests (floor ${floor})`));
