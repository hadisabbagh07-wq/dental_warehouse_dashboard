#!/usr/bin/env node
// The number of passing unit tests may only go up (tests/test-count-floor.txt).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { read, report, ROOT } from './lib/files.mjs';

const resultsPath = process.argv[2] ?? join(ROOT, 'coverage/vitest-results.json');
if (!existsSync(resultsPath)) {
  console.error(`✖ test count: ${resultsPath} is missing`);
  process.exit(1);
}
const results = JSON.parse(read(resultsPath));
const floor = Number.parseInt(read(join(ROOT, 'tests/test-count-floor.txt')).trim(), 10);
const passed = results.numPassedTests;
const skipped = (results.numPendingTests ?? 0) + (results.numTodoTests ?? 0);

const problems = [];
if (!Number.isInteger(floor)) problems.push('tests/test-count-floor.txt is not a number');
if (passed < floor)
  problems.push(`${passed} passing tests, below the floor of ${floor} (a test was removed?)`);
if (skipped > 0) problems.push(`${skipped} skipped/todo test(s): never skip tests to get green`);
if (passed > floor)
  console.log(`  note: ${passed} > floor ${floor}; raise tests/test-count-floor.txt in this PR`);

process.exit(report('test count', problems, `${passed} passing tests (floor ${floor})`));
