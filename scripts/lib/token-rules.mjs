/**
 * Rules behind scripts/check-tokens.mjs (unit-tested in tests/scripts).
 * Design values live only in src/core/tokens/tokens.css and the @theme in src/index.css.
 */

const ALLOWED_SPACING = new Set(['0', '1', '2', '3', '4', '5', '6', '8', 'px', 'auto', 'shell', 'reverse']);
// Longer prefixes first so `gap-x-4` is read as `gap-x` + `4`, not `gap` + `x-4`.
const SPACING_PREFIX = /^-?(gap-x|gap-y|space-x|space-y|gap|px|py|pt|pb|ps|pe|p|mx|my|mt|mb|ms|me|m)-(.+)$/;
const PHYSICAL =
  /^-?(ml|mr|pl|pr|left|right|inset-x|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|border-l|border-r|scroll-ml|scroll-mr|scroll-pl|scroll-pr)(-|$)|^(text-left|text-right|float-left|float-right|clear-left|clear-right)$/;
const ARBITRARY = /^[a-z-]+-\[.+\]$|^\[.+\]$/;

/**
 * Strips variants (`hover:`, `md:`, `dark:`) and the important marker. Colons inside
 * brackets (`bg-[url(https://…)]`, `[mask:none]`) belong to the value, not to a variant.
 */
function baseUtility(token) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i += 1) {
    const char = token[i];
    if (char === '[' || char === '(') depth += 1;
    else if ((char === ']' || char === ')') && depth > 0) depth -= 1;
    else if (char === ':' && depth === 0) start = i + 1;
  }
  return token.slice(start).replace(/^!/, '').replace(/!$/, '');
}

/** Problems for one class-like token, or [] when fine. */
export function checkClassToken(token) {
  const util = baseUtility(token);
  const problems = [];
  if (PHYSICAL.test(util)) problems.push(`physical direction "${token}" (use ms-/me-/ps-/pe-/start-/end-)`);
  if (ARBITRARY.test(util)) problems.push(`arbitrary value "${token}" (add a token instead)`);
  const spacing = SPACING_PREFIX.exec(util);
  if (spacing && !ALLOWED_SPACING.has(spacing[2] ?? '')) {
    problems.push(`spacing "${token}" is off the 4/8/12/16/20/24/32 scale`);
  }
  return problems;
}

const RAW_VALUE_PATTERNS = [
  // A hex colour ends at a non-word, non-hyphen char, so CSS ids like `#bad-form` don't match.
  [/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/, 'raw hex colour'],
  [/\b(rgb|rgba|hsl|hsla|oklch|oklab)\(/, 'raw colour function'],
  [/\b\d+(\.\d+)?px\b/, 'raw px value'],
];

const CSS_PHYSICAL =
  /\b(margin|padding|border)-(left|right)\b|(^|[\s;{])(left|right)\s*:|\b(text-align|float|clear)\s*:\s*(left|right)\b/;

/** Problems for one source file (path is repo-relative). */
export function checkSource(path, source, literals) {
  const problems = [];
  const isCss = path.endsWith('.css');

  if (isCss) {
    source.split('\n').forEach((text, index) => {
      // Only declaration values: `#add { … }` is an id selector, `color: #add` is a colour.
      const values = [...text.matchAll(/:([^;{}]*)/g)].map((m) => m[1] ?? '').join(' ');
      for (const [re, label] of RAW_VALUE_PATTERNS) {
        if (re.test(values)) problems.push(`${path}:${index + 1} ${label}`);
      }
      if (CSS_PHYSICAL.test(text)) problems.push(`${path}:${index + 1} physical CSS property`);
    });
    return problems;
  }

  source.split('\n').forEach((text, index) => {
    if (/\bstyle=\{\{/.test(text)) problems.push(`${path}:${index + 1} inline style object (use utilities)`);
  });

  for (const { value, line } of literals) {
    for (const [re, label] of RAW_VALUE_PATTERNS) {
      if (re.test(value)) problems.push(`${path}:${line} ${label} in "${value.slice(0, 60)}"`);
    }
    for (const token of value.split(/\s+/)) {
      if (token === '' || token.includes('${')) continue;
      for (const problem of checkClassToken(token)) problems.push(`${path}:${line} ${problem}`);
    }
  }
  return problems;
}
