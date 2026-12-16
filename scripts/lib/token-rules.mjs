/**
 * Rules behind scripts/check-tokens.mjs (unit-tested in tests/scripts).
 * Design values live only in src/core/tokens/tokens.css and the @theme in src/index.css.
 */

const ALLOWED_SPACING = new Set(['0', '1', '2', '3', '4', '5', '6', '8', 'px', 'auto', 'shell']);
const SPACING_PREFIX = /^-?(p|px|py|pt|pb|ps|pe|m|mx|my|mt|mb|ms|me|gap|gap-x|gap-y|space-x|space-y)-(.+)$/;
const PHYSICAL =
  /^-?(ml|mr|pl|pr|left|right|inset-x|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|border-l|border-r|scroll-ml|scroll-mr|scroll-pl|scroll-pr)(-|$)|^(text-left|text-right|float-left|float-right|clear-left|clear-right)$/;
const ARBITRARY = /^[a-z-]+-\[.+\]$|^\[.+\]$/;

/** Strips variants (`hover:`, `md:`, `dark:`) and the important marker. */
function baseUtility(token) {
  const parts = token.split(':');
  return (parts[parts.length - 1] ?? '').replace(/^!/, '').replace(/!$/, '');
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
  [/#[0-9a-fA-F]{3,8}\b/, 'raw hex colour'],
  [/\b(rgb|rgba|hsl|hsla|oklch|oklab)\(/, 'raw colour function'],
  [/\b\d+(\.\d+)?px\b/, 'raw px value'],
];

const CSS_PHYSICAL =
  /\b(margin|padding|border)-(left|right)\b|(^|[\s;{])(left|right)\s*:|text-align\s*:\s*(left|right)/;

/** Problems for one source file (path is repo-relative). */
export function checkSource(path, source, literals) {
  const problems = [];
  const isCss = path.endsWith('.css');

  if (isCss) {
    source.split('\n').forEach((text, index) => {
      for (const [re, label] of RAW_VALUE_PATTERNS) {
        if (re.test(text)) problems.push(`${path}:${index + 1} ${label}`);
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
