/**
 * Rules behind scripts/check-tokens.mjs (unit-tested in tests/scripts).
 * Design values live only in src/core/tokens/tokens.css and the @theme in src/index.css.
 */

const ALLOWED_SPACING = new Set(['0', '1', '2', '3', '4', '5', '6', '8', 'px', 'auto', 'shell', 'reverse']);
// Longer prefixes first so `gap-x-4` is read as `gap-x` + `4`, not `gap` + `x-4`.
const SPACING_PREFIX =
  /^-?(?:scroll-)?(gap-x|gap-y|space-x|space-y|gap|px|py|pt|pb|ps|pe|p|mx|my|mt|mb|ms|me|m)-(.+)$/;
// `left`/`right` only as utilities (`left-0`, `-right-2`), not the bare words.
const PHYSICAL =
  /^-?(left|right)-|^-?(ml|mr|pl|pr|inset-x|rounded-l|rounded-r|rounded-tl|rounded-tr|rounded-bl|rounded-br|border-l|border-r|scroll-ml|scroll-mr|scroll-pl|scroll-pr)(-|$)|^(text-left|text-right|float-left|float-right|clear-left|clear-right)$/;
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

const CSS_PHYSICAL_PROP =
  /^(margin|padding|border|scroll-margin|scroll-padding)-(left|right)(-|$)|^(left|right)$/;

function isPhysicalCss(prop, value) {
  if (CSS_PHYSICAL_PROP.test(prop)) return true;
  return /^(text-align|float|clear)$/.test(prop) && /\b(left|right)\b/.test(value);
}

/**
 * `prop: value` pairs of a stylesheet, with the line each declaration starts on. Only text
 * inside a block that ends in `;` or `}` is a declaration: selectors (`.right:hover {`,
 * `&:focus {`) and at-rule preludes (`@media (min-width: …) {`) end in `{` and are skipped;
 * values may span several lines. Comments are ignored.
 */
/** Blanks `/* … */ ` and whole-line `; // …` (SCSS) comments, keeping newlines for line numbers. */
function blankComments(source) {
  const blank = (comment) => comment.replace(/[^\n]/g, ' ');
  return source.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/^[ \t]*\/\/[^\n]*/gm, blank);
}

export function cssDeclarations(source) {
  const text = blankComments(source);
  const out = [];
  let depth = 0;
  let start = 0;
  let line = 1;
  let startLine = 1;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '{' || char === ';' || char === '}') {
      const segment = text.slice(start, i);
      const match = /^\s*([\w-]+)\s*:([\s\S]*)$/.exec(segment);
      if (char !== '{' && depth > 0 && match) {
        const lead = /^\s*/.exec(segment)?.[0] ?? '';
        const declLine = startLine + (lead.match(/\n/g)?.length ?? 0);
        out.push({ prop: (match[1] ?? '').toLowerCase(), value: match[2] ?? '', line: declLine });
      }
      if (char === '{') depth += 1;
      if (char === '}') depth = Math.max(0, depth - 1);
      start = i + 1;
      startLine = line;
    }
    if (char === '\n') line += 1;
  }
  return out;
}

/** At-rule preludes (`@media (min-width: 768px)`, `@apply ms-2`) with their line, comments removed. */
export function cssAtRules(source) {
  const text = blankComments(source);
  const out = [];
  let line = 1;
  let scanned = 0;
  // An at-rule starts a statement (file start, or after `{`, `}` or `;`), so `url(logo@2x.png)`
  // inside a value is not one; its prelude ends at `{`, `}` or `;`.
  for (const match of text.matchAll(/(^|[{};])\s*(@[^{};]*)/g)) {
    const at = match.index + match[0].length - (match[2] ?? '').length;
    for (let i = scanned; i < at; i += 1) if (text.charCodeAt(i) === 10) line += 1;
    scanned = at;
    out.push({ prelude: match[2] ?? '', line });
  }
  return out;
}

/**
 * Class-like tokens of a literal. Template expressions are cut out; a token glued to one
 * (`ml-${x}`, `${a}text-left`) is still checked by its static part (`ml-` is physical on its own).
 */
export function classTokens(value) {
  const tokens = [];
  for (const raw of withoutExpressions(value).split(/\s+/)) {
    for (const part of raw.split('\u0000')) if (part !== '') tokens.push(part);
  }
  return tokens;
}

/** Replaces each `${…}` (nested braces included) with a \u0000 marker. */
function withoutExpressions(value) {
  let out = '';
  let depth = 0;
  let quote = '';
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (depth === 0) {
      if (char === '$' && value[i + 1] === '{') {
        depth = 1;
        i += 1;
        out += '\u0000';
      } else {
        out += char;
      }
    } else if (quote !== '') {
      // Braces inside a string in the expression (`${open ? '{' : ''}`) don't count.
      if (char === '\\') i += 1;
      else if (char === quote) quote = '';
    } else if (char === "'" || char === '"' || char === '`') {
      quote = char;
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
    }
  }
  return out;
}

/** Problems for one source file (path is repo-relative). */
export function checkSource(path, source, literals) {
  const problems = [];
  const isCss = /\.s?css$/.test(path);

  if (isCss) {
    for (const { prop, value, line } of cssDeclarations(source)) {
      // Only declaration values: `#add { … }` is an id selector, `color: #add` is a colour.
      for (const [re, label] of RAW_VALUE_PATTERNS) {
        if (re.test(value)) problems.push(`${path}:${line} ${label}`);
      }
      if (isPhysicalCss(prop, value)) problems.push(`${path}:${line} physical CSS property "${prop}"`);
    }
    for (const { prelude, line } of cssAtRules(source)) {
      if (prelude.startsWith('@apply')) {
        for (const token of prelude.slice('@apply'.length).trim().split(/\s+/)) {
          for (const problem of checkClassToken(token)) problems.push(`${path}:${line} ${problem}`);
        }
      } else if (/\b\d+(\.\d+)?px\b/.test(prelude)) {
        problems.push(`${path}:${line} raw px breakpoint (use the tablet/desktop breakpoint tokens)`);
      }
    }
    return problems;
  }

  source.split('\n').forEach((text, index) => {
    if (/\bstyle=\{\{/.test(text)) problems.push(`${path}:${index + 1} inline style object (use utilities)`);
  });

  for (const { value, line } of literals) {
    for (const [re, label] of RAW_VALUE_PATTERNS) {
      if (re.test(value)) problems.push(`${path}:${line} ${label} in "${value.slice(0, 60)}"`);
    }
    for (const token of classTokens(value)) {
      for (const problem of checkClassToken(token)) problems.push(`${path}:${line} ${problem}`);
    }
  }
  return problems;
}
