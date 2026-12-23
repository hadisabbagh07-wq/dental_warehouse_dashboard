# CLAUDE.md — dental_warehouse_dashboard

Standing instructions for anyone (human or agent) working in this repo. They win over habits and defaults.
Details and reasons: `docs/api_contract.md`, `docs/adr/`, `docs/plan.md`.

## What this is

Super Admin web dashboard of a medical & dental supplies warehouse. Same Laravel REST API (Sanctum) as the Flutter mobile app.
**For `super_admin` only.** Admins and workers use the mobile app.

## Non-negotiables

1. **The server is the authority** for permissions and for every amount (totals, profit, debts, conversions, rounding). The UI parses and shows; it never adds, subtracts, converts or rounds money for any purpose other than display formatting.
2. **No app code without an approved plan.** Work in small vertical PRs (one slice each), Conventional Commits.
3. **`scripts/check.sh` must pass** before saying "done". Paste its summary in the PR.
4. **Never** delete, skip (`.skip`, `.only`, `test.fixme`) or weaken a failing test to get green. **Never** update visual snapshots silently: show before/after images to Saleh first and wait.
5. **Never invent API endpoints or fields.** The source of truth is the Postman collection v12 (never committed: it may hold tokens). If `docs/api_contract.md` doesn't have it, build it on the fake API and add it to "Backend follow-ups".
6. **Never invent package APIs.** Check the installed version's docs/types. No new package without saying why in the PR (and in ADR-0001 if it stays).

## Auth & roles

- Login = email + password (`POST /auth/login`). No self-service password reset.
- After login and on every session restore (`GET /auth/me`): if `role !== 'super_admin'` → `POST /auth/logout`, clear everything, show **"هذه اللوحة مخصصة للمدير العام فقط"**.
- Token handling per ADR-0003 (`VITE_AUTH_MODE`): bearer token in memory + `sessionStorage` only. Never `localStorage`, never logged, never in URLs or error reports.
- 401 anywhere → clear session → `/login` (except `401 invalid_credentials` on the login form = wrong email/password).

## API rules

- Base URL from `VITE_API_BASE_URL`. Never hardcode a host.
- One axios instance in `core/api` (auth header, `Accept: application/json`, `Accept-Language: ar`, 401 handling, exact-decimal JSON parsing).
- Envelope `{ success, code, message, data }`. Decide success by HTTP status / `error_code`, **never** by comparing `message`. Show the server's Arabic `message`.
- Zod schema for every request and response. Invalid data → typed `ApiError` (`kind: 'http' | 'network' | 'invalid_response'`), never a crash.
- 422 `errors` → mapped to form fields with `setError`; unknown keys → form-level alert.
- Retry **only GET** (timeouts/5xx, max 2). Never auto-retry POST/PUT/PATCH/DELETE (no Idempotency-Key yet). Disable submit buttons while pending to avoid double posts.
- Every endpoint path used in code must appear in `docs/api_contract.md` (enforced).

## Money

- Every amount is a `MoneyPair { usd, syp }` of branded `Decimal` strings, parsed from the JSON **text** (see ADR-0001). `number` must never hold money: no `parseFloat`, `Number()`, `+x`, `toFixed` on amounts.
- Format only through `core/money`: USD 2 decimals `$1,903.08`; SYP 0 decimals `24,740,000 ل.س`; tabular figures (`font-variant-numeric: tabular-nums`). Debts are shown in USD.
- Display rounding is **half-up on the decimal string**, display only. Never sum rounded (or unrounded) values in the UI: every total shown comes from the server.
- Exchange rate = `usd_to_syp`; edited via `POST /exchange-rates`.
- Prices typed in forms are sent as the exact decimal string typed (`price_currency` = `usd` | `syp`); the server converts.
- Cost price (**"سعر التكلفة"**, `prices.cost`) is visible only here (super admin) — never copy it into anything the mobile app reads. Never call it "جملة".
- SYP unit prices are rounded to the nearest 10 **by the server** (D7, handoff [5]). The UI never rounds or recomputes them.
- Fakes may compute (bigint minor units in `src/fake/money.ts`); real code never does.

## Business rules

- **Six fixed main categories** with a `key`: `human` بشري, `labs` مخابر, `dental` أسنان, `pharmacists` صيادلة, `braces` مشدات, `medical_devices` أجهزة طبية. Rename only: never offer "add main category" or delete on a main category. Subcategories have `key: null` (their main key is `parent.key`) and are full CRUD (D1).
- **Two selling prices** per product: `prices.first`, `prices.second` (+ `prices.cost`). Their names depend on the main category key and are defined **only** in `core/pricing` (pure, tested): human طبيب / عموم · dental طبيب / طالب · labs طبيب / عموم · pharmacists, braces, medical_devices صيدلي / عموم. Never show "السعر الأول/الثاني"; an unknown key shows "سعر 1" / "سعر 2" (D2).
- Products, categories and stock adjustments are created **only** in this dashboard. Purchase invoices use `/purchases` (shared with the admin mobile app; cancel is super admin only). `update_cost_price` (default true) sets the product cost to the last purchase cost on the server (D6).
- Customers: name, shop name, phone, address, notes. **No customer type** and no credit limit (D3). Nothing about price is derived from the customer: the **seller picks first / second on each line** (per-line `price_tier` is a target, fake-only until [10]; D4). v12's customer `price_tier` is neither shown nor sent.
- **No partial payment at sale** (finalize = full or debt; "تغيير حالة الدفع" offers `paid | unpaid` only). A **debt** is paid later in one or more payments or one full payment: "تسجيل دفعة" takes any amount up to the remaining, the server refuses more. `partial` is shown with the server's label (D9, [3]).
- Invoice actions (super admin): payment status (`PATCH /invoices/{id}/payment-status`), cancel (`POST /invoices/{id}/cancel`, blocked while the invoice has payments or returns: void the payments first), line edits on final invoices (items, prices, customer, notes). Cancel and every edit require a reason (sent as `reason`, BF-33). When the server refuses, show its message. Never auto-retried; confirmations name the invoice and its effect (D5).
- Profit per invoice line = selling price − cost stored on that line at sale time. Always read from the server.

## Architecture

```
src/
  app/        providers, router, layout shell (sidebar + header), repos.ts (picks Http/Fake)
  core/       api/ (client, envelope, errors, auth transport) · money/ · pricing/ · permissions/ · dates/
              tokens/ (design tokens) · ui/ (shadcn-based shared components) · charts/ · i18n/ar.ts · utils/
  features/<name>/
    api/      zod schemas + endpoints.ts (the only place paths are written)
    repo/     <Name>Repo.ts (interface) · Http<Name>Repo.ts · Fake<Name>Repo.ts
    hooks/    TanStack Query hooks (query keys in one keys.ts per feature)
    components/ · pages/
  fake/       in-memory db, MSW handlers, scenarios (dev/test only)
  gallery/    dev-only component gallery (/gallery)
```

- Data flow: **Page → hook → repo interface → http client → API.** Pages never call axios or fetch.
- A feature never imports another feature's `components/` or `pages/`. Shared things move to `core/` (enforced by `scripts/check-architecture.mjs`).
- `core/money`, `core/pricing`, `core/permissions`, `core/dates` are framework-free (no React imports) with **≥ 90 % coverage**.
- `VITE_USE_FAKE_DATA=true` → MSW answers the Http repos in the browser. Fake code and `/gallery` must not reach the production bundle (enforced).

## Design system (approved: Option B, `docs/design/dashboard-overview-option-b.png`)

- All tokens in **one** place: `src/core/tokens/tokens.css` (CSS variables, light + dark) mapped in the Tailwind `@theme`. **No raw hex, rgb, px font sizes, arbitrary Tailwind values (`p-[13px]`, `text-[#…]`) or inline style numbers in `src/features`** (enforced by `scripts/check-tokens.mjs`).
- Colors: primary `#3B82F6`, primaryStrong `#2563EB` (buttons), ink `#111827`, muted `#6B7280`, border `#EEF1F5`, page `#F5F7FA`, success `#15803D`/tint `#DFF6EA`, warning `#C2610C`/tint `#FFEBD6`/text `#9A4A08`, danger `#D63B57`/tint `#FFE4E8`/text `#B4233E`, violet `#7C3AED`/tint `#EDE9FE`, sky tint `#DBEAFE`. Profit = green; sales bars = light blue, current period = primary.
- Sidebar: right side (RTL), `#111827`, radius 26px, floating with 14px margin, white text, active item = blue pill `#2563EB`; logo on top, user card + logout at the bottom. Nav order: نظرة عامة، المنتجات والأسعار، الفئات، المخزون والمشتريات، الفواتير، الزبائن، الديون (badge = overdue count)، التقارير، المستخدمون.
- Cards: white, 1px `#EEF1F5` border, radius 22px; inner tiles 16px; pills fully rounded.
- Rate card: gradient 155deg `#7DB8FF → #4B8FF7 → #3B7BEF`, border `#A9CEFF`, soft blue shadow, white "تعديل السعر" button.
- Font: IBM Plex Sans Arabic 400/500/600/700, self-hosted. Spacing scale 4/8/12/16/20/24/32 only.
- Dark theme tokens (ships after light): background `#0B1120`, surface `#111827`, surfaceAlt `#1F2937`, border `#273244`, ink `#F3F4F6`, muted `#9CA3AF`, primary `#60A5FA`.

## RTL, states, accessibility

- `<html lang="ar" dir="rtl">`. **Logical properties only**: `ms-/me-/ps-/pe-/start-/end-/text-start/text-end`, `margin-inline-start`, `inset-inline-*`. Never `ml-/mr-/pl-/pr-/left-/right-/text-left/text-right` (enforced).
- Charts read right-to-left: oldest on the right (`core/charts` defaults).
- Every page has: loading skeleton, empty state that says what to do next, error state with "إعادة المحاولة", offline banner.
- WCAG AA contrast, full keyboard navigation, visible focus ring, a `<label>` on every input, `aria-label` on icon-only buttons, tables with `<th scope>`, small grey text ≥ 14px.
- Supported widths: 1280px and up, down to 1024px (tablet). Phone is not a target.
- Dates: Arabic Levantine month names (كانون الأول), `Asia/Damascus`, Latin digits. Weeks start on **Saturday**.

## Copy

Plain Arabic. Buttons say exactly what happens: "حفظ المنتج"، "تسجيل الدفعة"، "حذف الفئة". No "موافق"/"إرسال". Destructive confirmations name the thing being deleted. All strings in `core/i18n/ar.ts` or the feature's `copy.ts`.

## Quality gate — `scripts/check.sh` (local and CI, same script)

1. `tsc --noEmit` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`)
2. ESLint, **0 warnings**
3. Prettier check
4. Vitest unit + integration
5. Test-count floor (`tests/test-count-floor.txt`; the count may only go up — raise the floor in the same PR that adds tests)
6. Coverage ≥ 90 % for `core/money`, `core/pricing`, `core/permissions`, `core/dates`
7. Production build
8. No raw design values / physical directions / off-scale spacing anywhere in `src` outside the token files (`check-tokens.mjs`); import boundaries (`check-architecture.mjs`)
9. No gallery, MSW or fake code in `dist/` (`check-bundle.mjs`)
10. Every endpoint path in code is in `docs/api_contract.md` (`check-endpoints.mjs`)
11. Playwright e2e + axe + visual screenshots match the committed snapshots (Docker image, fixed clock)

## PR routine

Branch `feat/<phase>-<slice>` from `main`. Conventional Commit title. After each PR: run `scripts/check.sh`, paste the summary, attach screenshots of every new/changed screen, list any new Backend follow-ups.
