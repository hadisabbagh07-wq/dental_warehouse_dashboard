# Delivery plan — Super Admin dashboard

Status: **approved by Saleh on 2026-12-16** (answers recorded under _Decisions_). **Updated 2026-12-17** with decisions D1–D8. **Re-aligned 2026-12-21 (Phase 0d)** with the Postman collection v12, the source of truth: D1–D7 rewritten, D9 added. Phases 0 and 1 are merged. **Updated 2026-12-22** (same as the mobile app): no customer type (D3), the seller picks the price on each line (D4), labs price names طبيب / عموم (D2).

Each phase is one or more small **vertical** PRs (UI + hook + repo + fake + tests for one slice), Conventional Commits, branch `feat/<phase>-<slice>`.
Every PR: `scripts/check.sh` green, summary pasted, screenshots of new/changed screens, new backend follow-ups listed.
Endpoints and gaps per page: `docs/api_contract.md`. Follow-ups shared with the mobile app use the handoff numbers (**[1]–[11]**, `docs/backend_handoff.md` in the mobile repo); dashboard-only ones are **BF-nn**.

## Phase 0 — Foundation (3 PRs)

**0a `chore: scaffold, tokens and quality gate`**

- Vite + React + TS strict, ESLint (0 warnings), Prettier, Vitest, Playwright (Docker), MSW wiring, `.env.example`.
- `core/tokens/tokens.css` (light + dark variables) + Tailwind `@theme`; self-hosted IBM Plex Sans Arabic; `dir="rtl"`.
- `core/money` (exact-decimal JSON parsing + formatters), `core/dates` (Asia/Damascus, Arabic months) with table tests ≥ 90 %.
- `scripts/check.sh` + `check-tokens.mjs`, `check-bundle.mjs`, `check-endpoints.mjs`, test-count floor; GitHub Actions running the same script.
- `/gallery` (dev only) with first primitives: Button, Card, Badge/Pill, Input, Skeleton, EmptyState, ErrorState, OfflineBanner.

**0b `feat(auth): login and super-admin guard`**

- axios client (envelope, `ApiError`, 401 handling, GET-only retry), `AuthTransport` (bearer now, ADR-0003).
- Login page (email + password, server errors on fields), session restore via `GET /auth/me`, non-super-admin → logout + "هذه اللوحة مخصصة للمدير العام فقط".
- Tests: unit (envelope/errors), MSW integration (all login outcomes incl. 429), e2e login, visual: login page.

**0c `feat(shell): layout shell`**

- Floating dark sidebar (right), nav items, active pill, debts badge (`GET /debts`), user card + logout; page header (title, date, search slot, actions slot); route stubs for every page with empty states.
- Visual: shell at 1280 and 1024.

**0d `docs: re-align with Postman v12`**

- `docs/api_contract.md` rewritten from v12 (old endpoints mapped or marked `[fake-only]`, §12), `core/pricing` (6 main category keys, price names), fake categories / debtors on the v12 shapes, this plan and CLAUDE.md.

## Phase 1 — Overview page (3 PRs)

- **1a** KPI row: rate card + "تعديل السعر" dialog, sales today/week/month, profit of the month (+ margin). Sales + profit chart (daily on real API; weekly/monthly on fakes until BF-07; USD/SYP toggle).
- **1b** Product widgets: best sellers, most profitable (real `top-products`), stagnant (fake until BF-21). Low-stock alerts with "فاتورة شراء" action.
- **1c** Debts card (total, biggest debtors real; aging buckets fake until BF-22), workers' performance (real counts/sales; share and "تعديلات السعر" fake until BF-05/06 — a server count, D8), rate history chart + latest changes.
- Visual: full overview matching `docs/design/dashboard-overview-option-b.png`; plus loading/empty/error variants.

## Phase 2 — Products & prices (2 PRs)

- **2a** Products table: server pagination, search, main category key / subcategory / manufacturer / status (fake-only, BF-11) / low-stock filters kept in the URL (sort after BF-11), "سعر التكلفة" column (BF-12), the two selling prices `first` / `second` with the price names of the product's main category key (D2, `core/pricing`).
- **2b** Product form (create/edit/delete): asks for the two prices named for its main category + "سعر التكلفة" (D2; `first_price`, `second_price`, `cost_price` as in v12), image upload on create (`image`; changing it on edit is fake-only until BF-14), product page with activate / deactivate (`PUT` with every field sent back unchanged) and delete (confirmation names the product), prices in USD or SYP (`price_currency`), server field errors, "حفظ المنتج".

## Phase 3 — Categories (1 PR)

Tree with the **six fixed main categories** (keys `human`, `labs`, `dental`, `pharmacists`, `braces`, `medical_devices`; name, description, sort and active only, no add/delete — D1, enforcement [7]) and their subcategories (`key: null`, main key = `parent.key`; full CRUD: create/edit/reorder/activate, delete with the "has products" error). Product counts. Price names shown per main category from `core/pricing` (added in 0d).

## Phase 4 — Stock & purchases (2 PRs)

- **4a** Stock page: inventory header (`/reports/inventory`), movements table, single-product stock adjustment (`POST /products/{id}/stock`), barcode/product-code lookup.
- **4b** Purchase invoices (multi-line) on v12 `/purchases` (list, details, create; cancel for the super admin — D6). Lines by `product_id` or barcode, quantity, unit cost, optional new first/second price; "تحديث سعر التكلفة" (`update_cost_price`, default on). Supplier is free text. "فاتورة شراء" from low-stock lands here pre-filled.

## Phase 5 — Invoices & corrections (3 PRs)

- **5a** Invoices table: status, seller, customer search (real); date range and payment status (fake until BF-04).
- **5b** Invoice details (items with each line's price name — D4, per-line `price_tier` chosen by the seller, fake-only until [10]; totals, payments, returns, reissue links) + returns list.
- **5c** Super-admin actions (D5), v12 endpoints, no auto-retry, button disabled while pending:
  - "تغيير حالة الدفع": `PATCH /invoices/{id}/payment-status` → paid (currency, method cash/card/bank_transfer, note) or unpaid (reason). No partial (D9).
  - Cancel and every edit ask for a required reason (sent as `reason`, BF-33).
  - "إلغاء الفاتورة": `POST /invoices/{id}/cancel`; refused while it has payments, never with returns or once replaced (show the server's message) (void its payments first with `POST /payments/{id}/void`); confirm dialog names the invoice and the effect.
  - Edit a final invoice: add a line (`POST /invoices/{id}/items`), change quantity (`PATCH …/items/{item}`), remove a line (`DELETE …/items/{item}`, fake-only until handoff "Also open"), change prices (`PUT /invoices/{id}/prices`), customer / notes (`PATCH /invoices/{id}`). Each answer is the whole invoice; no preview step.
  - Tests: MSW integration for each action incl. 422 and double-click, e2e per flow, visual: dialogs.

## Phase 6 — Customers & debts (2 PRs)

- **6a** Customers table + form (create/edit/delete; no customer type — D3), customer page: account balance, open invoices, payments.
- **6b** Debts page: summary, invoices with debt (filters/sort), debtors, payments list, void payment (super admin); record payment on account if Q7 = yes.

## Phase 7 — Users (1 PR)

List, create/edit admin & worker, activate/deactivate, reset password (fake until BF-20).

## Phase 8 — Exchange rate (1 PR)

Rate page: current rate, edit dialog with confirmation that explains the repricing, full history table + chart, who changed it.

## Phase 9 — Reports (1–2 PRs)

Date-range reports: sales series, top products (quantity/profit), sellers, customers, inventory value, debts. Print-friendly layout (Q12).

## Phase 10 — Deploy (1 PR)

Production build pipeline, hosting per Q11, security headers (CSP `script-src 'self'`, HSTS), cache rules for hashed assets, env per environment, smoke e2e against staging.

## Phase 11 — Dark theme (1 PR)

Theme toggle + dark tokens (already defined in 0a), visual snapshots for both themes.

---

## Decisions (Saleh, 2026-12-16)

| #   | Topic              | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Auth               | **Bearer token** now: the API runs on Railway (`*.up.railway.app` cannot share cookies between subdomains). Move to Sanctum cookie auth when we have our own domain (`api.<domain>` + `admin.<domain>`). `AuthTransport` stays swappable (ADR-0003).                                                                                                                                                                                                        |
| Q2  | Purchase invoices  | **Updated by D6 (v12):** supplier is free text (`supplier_name`, no suppliers endpoint). Was: supplier (name, phone; pick a saved supplier or add a new one), supplier invoice number, date, currency (`usd`\|`syp`), lines (product, quantity, unit cost), notes. Saving increases stock and sets the product's cost to the **last** purchase cost (server side). Past sales keep their stored cost, so old profit never changes. Now real (`/purchases`). |
| Q3  | Display rounding   | Round **half-up for display only**, on the decimal string (no floats). Never sum rounded values in the UI; every total shown comes from the server. BF-01 is **P1**.                                                                                                                                                                                                                                                                                        |
| Q4  | Week start         | Saturday, Asia/Damascus.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q5  | Header range       | KPI cards fixed (today / this week / this month); the range drives the chart, product widgets and workers' table; default = this month.                                                                                                                                                                                                                                                                                                                     |
| Q6  | Prices (old)       | ~~All 5 prices required~~ **Superseded by D2** (two selling prices + cost). The UI never fills prices.                                                                                                                                                                                                                                                                                                                                                      |
| Q7  | Payments           | Void payment (super admin) + record a payment on a customer's account. Returns / settle / reissue stay in the mobile app.                                                                                                                                                                                                                                                                                                                                   |
| Q8  | Users              | Only `admin` and `worker` can be created; deactivate instead of delete.                                                                                                                                                                                                                                                                                                                                                                                     |
| Q9  | Debts badge        | Overdue invoices (`/debts.summary.overdue_invoices`).                                                                                                                                                                                                                                                                                                                                                                                                       |
| Q10 | Digits             | Latin.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Q11 | Hosting            | Static files under `admin.<domain>` (Nginx) once the domain exists; Cloudflare Pages as alternative.                                                                                                                                                                                                                                                                                                                                                        |
| Q12 | Reports export     | Print-friendly pages in Phase 9; Excel later if needed.                                                                                                                                                                                                                                                                                                                                                                                                     |
| Q13 | Inactive products  | Shown with a "غير نشط" pill + active filter (BF-11).                                                                                                                                                                                                                                                                                                                                                                                                        |
| Q14 | Header search      | 3 parallel searches (products, invoices, customers), grouped; exact invoice number opens it.                                                                                                                                                                                                                                                                                                                                                                |
| Q15 | Backend follow-ups | Kept in `docs/api_contract.md`; Saleh forwards them to the backend owner.                                                                                                                                                                                                                                                                                                                                                                                   |

## Decisions (Saleh, 2026-12-17; re-aligned with v12 on 2026-12-21)

| #   | Topic             | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Main categories   | **(v12)** Six **fixed** main categories with `key`: `human` بشري، `labs` مخابر، `dental` أسنان، `pharmacists` صيادلة، `braces` مشدات، `medical_devices` أجهزة طبية. Rename only, never created or deleted ([7]). Subcategories have `key: null`; their main key is `parent.key`. Full CRUD on subcategories.                                                                                                                                                                                                                                                                                                                                                                 |
| D2  | Product prices    | **(v12)** `prices.first`, `prices.second` (MoneyPair) + `prices.cost` (super admin). Price names in one table in `core/pricing`: human طبيب / عموم · dental طبيب / طالب · labs طبيب / عموم (was جملة / مفرق until 22 Dec 2026) · pharmacists, braces, medical_devices صيدلي / عموم. Never show "السعر الأول/الثاني"; unknown key → "سعر 1" / "سعر 2". Cost is **"سعر التكلفة"**.                                                                                                                                                                                                                                                                                             |
| D3  | Customer type     | **None** (Saleh, 22 Dec 2026, same as the mobile app). Customers have no type and no price of their own: no type field, column, filter or badge anywhere. v12's customer `price_tier` is ignored (not shown, not sent).                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D4  | Invoice lines     | **(target)** The seller picks `price_tier: first \| second` on each line by hand; nothing is derived from the customer (+ `category_key` for its name). Fake-only until [10] / [8].                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D5  | Invoice actions   | **(v12)** Super admin: payment status (`PATCH /invoices/{id}/payment-status`, paid \| unpaid), cancel (`POST /invoices/{id}/cancel`, blocked with payments or returns; void payments first with `POST /payments/{id}/void`), line edits on final invoices (items, prices, customer, notes). The old void / revise / preview / payment-correction endpoints are dropped. Cancel and every final-invoice edit require a reason in the UI (sent as `reason`; stored after BF-33). Cancel is refused with payments (void them first), never allowed with returns or once replaced; the server's message is shown when it refuses. Confirmations name the invoice and the effect. |
| D6  | Purchase invoices | **(v12)** `/purchases`: list, details, create, cancel (super admin). Lines `product_id` or `barcode`, `quantity`, `unit_cost`, optional `first_price` / `second_price`; `update_cost_price` (default true) sets the product cost to the last purchase cost on the server. Super admin sees costs ([2] hides them from admin only).                                                                                                                                                                                                                                                                                                                                           |
| D7  | SYP rounding      | The server rounds product unit prices in SYP to the nearest 10 ([5]). The dashboard shows server values only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D8  | "تعديلات السعر"   | Stays BF-06: count of price edits on invoices, from the server. The 25 % discount warning is mobile-only and not logged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D9  | No partial sale   | **(v12, clarified by Saleh 22 Dec)** No partial payment **at sale** only: finalize is full payment or debt ([3]); "تغيير حالة الدفع" offers paid / unpaid only. A **debt** is paid later in one or more payments (installments) or in one full payment (`POST /invoices/{id}/payments`, any amount up to the remaining; more is refused by the server). `partial` from the server is shown with its label ("مدفوعة جزئياً").                                                                                                                                                                                                                                                  |

## Notes

- Package versions were checked on npm on 2026-12-16 (ADR-0001). TypeScript and ESLint stay one major back (6.0.3 / 9.39.5) because typescript-eslint and jsx-a11y don't support the newest majors yet.
- Things the collection **does** have that were expected to be missing: profit in `sales-series` and most-profitable products (`top-products?sort=profit`).
