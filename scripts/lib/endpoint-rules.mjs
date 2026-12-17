/** "/products/{id}", "/products/:id", "/products/${id}" → "/products/{}". Query strings dropped. */
export function normalizePath(path) {
  return (path.split('?')[0] ?? '')
    .replace(/\$\{[^}]+\}/g, '{}')
    .replace(/\{[^}]*\}/g, '{}')
    .replace(/:[A-Za-z_]+/g, '{}')
    .replace(/\/+$/, '');
}

/**
 * Normalised paths of every `METHOD /path` written in backticks in the contract,
 * except the "Not used by the dashboard" section.
 */
export function documentedPaths(contract) {
  const usable = contract.replace(/\n## \d+\. Not used by the dashboard[\s\S]*?(?=\n## )/, '\n');
  return new Set(
    [...usable.matchAll(/`(?:GET|POST|PUT|PATCH|DELETE) (\/[^`\s]*)`/g)].map((m) =>
      normalizePath(m[1] ?? ''),
    ),
  );
}
