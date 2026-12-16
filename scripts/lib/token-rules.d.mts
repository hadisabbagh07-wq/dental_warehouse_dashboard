export function checkClassToken(token: string): string[];
export function checkSource(
  path: string,
  source: string,
  literals: { value: string; line: number }[],
): string[];
export function classTokens(value: string): string[];
export function cssDeclarations(source: string): { prop: string; value: string; line: number }[];
export function cssAtRules(source: string): { prelude: string; line: number }[];
