export const ROOT: string;
export function listFiles(dir: string, pattern: RegExp, visited?: Set<string>): string[];
export function rel(path: string): string;
export function read(path: string): string;
export function stringLiterals(source: string): { value: string; line: number }[];
export function report(name: string, problems: string[], okMessage: string): 0 | 1;
