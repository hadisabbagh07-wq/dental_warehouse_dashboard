export function checkTestCount(
  results: { numPassedTests?: unknown; numPendingTests?: number; numTodoTests?: number },
  floor: number,
  resultsPath?: string,
): { passed: unknown; problems: string[]; notes: string[] };
