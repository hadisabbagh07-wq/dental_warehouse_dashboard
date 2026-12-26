import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Money must never become a JS number. Applies to all TypeScript in the repo except the fake backend
 * (src/fake may compute with bigint). Lint can't see types, so the float-producing calls are banned
 * outright; the rare non-money integer parse uses Number.parseInt / Number.isInteger.
 */
const moneySafety = [
  {
    // Calls and references alike: `parseFloat(x)`, `Number.parseFloat(x)`, `.map(parseFloat)`.
    selector: "Identifier[name='parseFloat'], MemberExpression[property.value='parseFloat']",
    message: 'No parseFloat: money is a Decimal string (core/money).',
  },
  {
    // Bare `parseInt` (also via `window.` / `globalThis['…']`); `Number.parseInt` is the one
    // sanctioned form, for non-money integers.
    selector:
      ":not(MemberExpression) > Identifier[name='parseInt'], MemberExpression[object.name=/^(window|globalThis|self|top|parent|frames)$/][property.name='parseInt'], MemberExpression[object.name=/^(window|globalThis|self|top|parent|frames)$/][property.value='parseInt']",
    message: 'No bare parseInt: use Number.parseInt, and only for non-money integers.',
  },
  {
    // `Number(x)`, `new Number(x)` and `.map(Number)`; `Number.parseInt` / `Number.isInteger` stay allowed.
    // `window.Number(x)` / `globalThis['Number']` too, but not unrelated data like `row.Number`.
    selector:
      "Identifier[name='Number']:not(MemberExpression > .object, MemberExpression > .property, Property > .key, TSPropertySignature > .key, PropertyDefinition > .key, MethodDefinition > .key, TSTypeReference > .typeName), MemberExpression[object.name=/^(window|globalThis|self|top|parent|frames)$/][property.name='Number'], MemberExpression[object.name=/^(window|globalThis|self|top|parent|frames)$/][property.value='Number']",
    message:
      'No Number(x) or Number as a function: money is a Decimal string (core/money). Use Number.parseInt for non-money integers.',
  },
  {
    selector: "UnaryExpression[operator='+']",
    message: 'No unary + conversion: money is a Decimal string (core/money).',
  },
  {
    // Any reference, so `Number.prototype.toFixed.call(x, 2)` is caught too.
    selector: "MemberExpression[property.name='toFixed'], MemberExpression[property.value='toFixed']",
    message: 'No toFixed: format through core/money.',
  },
];

// Any `.localStorage` / `['localStorage']` / `{ localStorage } =`, whatever the object
// (window, globalThis, self, top, parent, frames, document.defaultView, …).
const storageBan = [
  { property: 'localStorage', message: 'Never use localStorage (tokens: memory + sessionStorage only).' },
];

export default tseslint.config(
  {
    ignores: ['dist', 'dist-e2e', 'coverage', 'playwright-report', 'test-results', 'node_modules'],
  },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-console': 'error',
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'Never use localStorage (tokens: memory + sessionStorage only).' },
      ],
      'no-restricted-properties': ['error', ...storageBan],
      'no-restricted-syntax': ['error', ...moneySafety],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    // Hooks live in .ts files too (features/*/hooks).
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat['recommended-latest']],
  },
  {
    files: ['src/**/*.tsx'],
    extends: [reactRefresh.configs.vite, jsxA11y.flatConfigs.strict],
    rules: {
      // A wide table scrolls sideways at 1024 px; its named region must take keyboard focus
      // (axe scrollable-region-focusable), so `tabIndex` is allowed on role="region" too.
      'jsx-a11y/no-noninteractive-tabindex': ['error', { tags: [], roles: ['tabpanel', 'region'] }],
    },
  },
  {
    // The fake backend may compute (bigint minor units), which needs Number/unary +/parseInt for
    // ids and counts. The float bans (parseFloat, toFixed) still apply there.
    files: ['src/fake/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...moneySafety.filter((rule) => /parseFloat|toFixed/.test(rule.selector)),
      ],
    },
  },
  {
    files: ['vite.config.ts', 'vitest.config.ts', 'playwright.config.ts', 'e2e/**', 'scripts/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs,cjs,jsx}'],
    extends: [js.configs.recommended, tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },
);
