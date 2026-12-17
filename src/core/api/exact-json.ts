/**
 * Exact JSON parsing (ADR-0001).
 *
 * Every JSON number is kept as the exact text the server wrote, wrapped in `JsonNumber`, so money
 * never passes through a binary float. Zod schemas decide what each number becomes:
 * money → `Decimal` (core/money), ids/counts → `number` (safe integers only).
 *
 * Uses the reviver `context.source` argument (JSON.parse source text access, Baseline 2025).
 */

export class JsonNumber {
  readonly source: string;

  constructor(source: string) {
    this.source = source;
    Object.freeze(this);
  }
}

export class UnsupportedBrowserError extends Error {
  constructor() {
    super('JSON.parse source text access is not supported by this browser.');
    this.name = 'UnsupportedBrowserError';
  }
}

interface ReviverContext {
  source?: string;
}

function reviver(_key: string, value: unknown, context?: ReviverContext): unknown {
  if (typeof value !== 'number') return value;
  if (context?.source === undefined) throw new UnsupportedBrowserError();
  return new JsonNumber(context.source);
}

/** Parses JSON text; every number becomes a `JsonNumber` holding its source text. */
export function parseJsonExact(text: string): unknown {
  return JSON.parse(text, reviver) as unknown;
}

/** True when the runtime exposes the original text of JSON numbers. */
export function supportsJsonSource(): boolean {
  try {
    const parsed = parseJsonExact('{"v":0.10}') as { v: unknown };
    return parsed.v instanceof JsonNumber && parsed.v.source === '0.10';
  } catch {
    return false;
  }
}
