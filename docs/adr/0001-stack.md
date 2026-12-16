# ADR-0001: Frontend stack

- Status: Proposed (awaiting Saleh's approval)
- Date: 2026-12-16

## Context

Super Admin web dashboard for an Arabic, RTL, money-heavy back office. Same Laravel/Sanctum API as the Flutter app. Requirements: strict types, validation at the API boundary, server-side tables, forms with server field errors, exact money handling, fake API for dev/tests, visual regression tests, one token source for design values.

## Decision

Versions checked on npm on 2026-12-16 (`npm view <pkg> version`). Exact versions are pinned in `package.json` (no `^`), upgraded on purpose through Renovate-style PRs.

| Concern | Package | Version | Why / note |
|---|---|---|---|
| Runtime | Node.js | 22 LTS (≥ 22.22) | `react-router@8` requires ≥ 22.22 |
| UI | react, react-dom | 19.3.1 | |
| Language | typescript | **6.0.3** | Latest is 7.0.2 (native compiler) but `typescript-eslint@8.76.0` peers `typescript <6.1.0`. Move to 7 when typescript-eslint supports it. |
| Build | vite, @vitejs/plugin-react | 8.4.4, 6.3.1 | |
| Routing | react-router | 8.5.4 | Used in *data/library mode* (`createBrowserRouter`), not framework mode: this is a static SPA |
| Server state | @tanstack/react-query | 5.108.7 | |
| HTTP | axios | 1.22.0 | Chosen over ky 2.3.0: request/response interceptors, upload progress for product images, `transformResponse` hook for exact-decimal parsing |
| Validation | zod | 4.6.7 | Every request and response schema |
| Styling | tailwindcss, @tailwindcss/vite | 4.3.5 | Tokens via `@theme` in one CSS file; logical utilities (`ms-`, `pe-`, `start-`) |
| Components | shadcn (CLI) 4.24.1 + radix-ui 1.8.4 | | shadcn copies source into `src/core/ui`; restyled to our tokens. Brings its usual helpers: class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3, tw-animate-css 1.5.0 |
| Icons | lucide-react | 1.93.0 | shadcn's icon set; matches the line icons in the design |
| Toasts | sonner | 2.0.8 | shadcn's toast component |
| Tables | @tanstack/react-table | 9.3.1 | New major (v9): API is verified against its docs when Phase 2 starts; if v9 blocks us we pin 8.x and record it here |
| Forms | react-hook-form, @hookform/resolvers | 7.93.0, 7.0.21 | |
| Charts | recharts | 3.11.3 | See ADR-0002 |
| Dates | date-fns, @date-fns/tz | 4.4.0, 1.5.0 | Week/month boundaries in `Asia/Damascus` for report ranges. Display uses `Intl.DateTimeFormat('ar-SY', { timeZone: 'Asia/Damascus', numberingSystem: 'latn' })` (Levantine month names: كانون الأول) |
| Font | @fontsource/ibm-plex-sans-arabic | 5.3.1 | Self-hosted woff2 (400/500/600/700) bundled by Vite; no Google Fonts at runtime |
| Unit tests | vitest, @vitest/coverage-v8, jsdom | 5.1.2, 5.1.2, 31.3.0 | |
| Component tests | @testing-library/react, user-event, jest-dom | 16.3.3, 14.6.15, 8.0.0 | |
| Fake API | msw | 3.0.11 | See ADR-0004 |
| E2E + visual | @playwright/test | 1.66.0 | Run in the official Playwright Docker image so screenshots are identical locally and in CI |
| A11y checks | @axe-core/playwright | 4.14.1 | Extra package: automated WCAG AA checks on every page in e2e |
| Lint | eslint **9.39.5**, @eslint/js, typescript-eslint 8.76.0, eslint-plugin-react-hooks 7.1.1, eslint-plugin-jsx-a11y 6.10.2, eslint-plugin-react-refresh 0.5.8 | | ESLint 10.17 is out but `eslint-plugin-jsx-a11y` peers only up to ESLint 9 |
| Format | prettier, prettier-plugin-tailwindcss | 3.10.3, 0.8.1 | Plugin sorts classes so diffs stay small |

### Money: no decimal library

Amounts arrive as JSON numbers. We do **not** let them become JS numbers:

1. The axios instance replaces the default JSON parser with `JSON.parse(text, reviver)`; the reviver uses `context.source` (*JSON.parse source text access*, Baseline 2025: Chrome/Edge 114, Firefox 135, Safari 18.4; Node 22) to keep every number's **original text**.
2. Zod money schemas accept only that text (`/^-?\d+(\.\d+)?$/`) and brand it `Decimal`.
3. `core/money` formats a `Decimal` with string-digit operations only (group thousands, pad/round to the display precision). No arithmetic happens anywhere in the real app, so `decimal.js`/`big.js` are not needed. Fakes (which do compute) use integer minor units with `bigint`.

Browsers older than the versions above are unsupported; the app shows an "update your browser" screen if `context.source` is missing (feature check at boot).

## Consequences

- Two packages are held one major back (TypeScript, ESLint) for plugin compatibility; revisit each quarter.
- No `lossless-json`/`decimal.js` dependency; the money formatter is ours and must keep ≥ 90 % coverage with table tests.
- Not added (would need a reason first): state libraries (Zustand/Redux), i18n framework (UI is Arabic only; strings live in `core/i18n/ar.ts`), CSS-in-JS, lodash, moment.
