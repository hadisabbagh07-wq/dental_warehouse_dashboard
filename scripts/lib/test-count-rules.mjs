/** Rules behind scripts/check-test-count.mjs (unit-tested in tests/scripts). */

/** Problems for a Vitest JSON result against the floor; `notes` are informational. */
export function checkTestCount(results, floor, resultsPath = 'results') {
  const passed = results.numPassedTests;
  const skipped = (results.numPendingTests ?? 0) + (results.numTodoTests ?? 0);
  const problems = [];
  const notes = [];
  if (!Number.isInteger(floor)) problems.push('tests/test-count-floor.txt is not a number');
  if (!Number.isInteger(passed)) {
    problems.push(`${resultsPath} has no numPassedTests count`);
    return { passed, problems, notes };
  }
  if (passed < floor)
    problems.push(`${passed} passing tests, below the floor of ${floor} (a test was removed?)`);
  if (skipped > 0) problems.push(`${skipped} skipped/todo test(s): never skip tests to get green`);
  if (passed > floor) notes.push(`${passed} > floor ${floor}; raise tests/test-count-floor.txt in this PR`);
  return { passed, problems, notes };
}
