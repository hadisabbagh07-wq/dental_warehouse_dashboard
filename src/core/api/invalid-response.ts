import type { z } from 'zod';

/**
 * Where a response broke its schema: the field paths and the kind of problem only, never the
 * values (they can hold customer data or tokens). E.g. `items.3.manufacturer (invalid_type)`.
 */
export function zodIssuePaths(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    return `${path === '' ? '(root)' : path} (${issue.code})`;
  });
}

/** One console line for a response the dashboard can't read: method, path (no query) and fields. */
export function invalidResponseLog(
  method: string | undefined,
  url: string | undefined,
  error: z.ZodError,
): string {
  const path = (url ?? '').split('?')[0] ?? '';
  return `API: unexpected response for ${(method ?? 'get').toUpperCase()} ${path}: ${zodIssuePaths(error).join(', ')}`;
}
