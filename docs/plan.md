# Delivery plan — Super Admin dashboard

Status: **approved by Saleh on 2026-12-16** (answers recorded under _Decisions_). **Updated 2026-12-17** with decisions D1–D8 (fixed categories, two prices, lab customers, invoice corrections, shared purchase invoices, SYP rounding). Phase 0a is merged.

Each phase is one or more small **vertical** PRs (UI + hook + repo + fake + tests for one slice), Conventional Commits, branch `feat/<phase>-<slice>`.
Every PR: `scripts/check.sh` green, summary pasted, screenshots of new/changed screens, new backend follow-ups listed.
Endpoints and gaps per page: `docs/api_contract.md`. Follow-ups are referred to as **BF-nn**.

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

## Phase 1 — Overview page (3 PRs)

- **1a** KPI row: rate card + "تعديل السعر" dialog, sales today/week/month, profit of the month (+ margin). Sales + profit chart (daily on real API; weekly/monthly on fakes until BF-07; USD/SYP toggle).
- **1b** Product widgets: best sellers, most profitable (real `top-products`), stagnant (fake until BF-21). Low-stock alerts with "فاتورة شراء" action.
- **1c** Debts card (total, biggest debtors real; aging buckets fake until BF-22), workers' performance (real counts/sales; share and "تعديلات السعر" fake until BF-05/06 — a server count, D8), rate history chart + latest changes.
- Visual: full overview matching `docs/design/dashboard-overview-option-b.png`; plus loading/empty/error variants.

## Phase 2 — Products & prices (2 PRs)

- **2a** Products table: server pagination, search, category/manufacturer/low-stock filters (sort + active filter after BF-11), "سعر التكلفة" column (BF-12), the two selling prices `first` / `second` with the labels of the product's price group (D2).
- **2b** Product form (create/edit/delete): asks for the group's two prices + "سعر التكلفة" (D2; `first_price`/`second_price` fake-only until BF-29), image upload (edit image after BF-14), prices in USD or SYP (`price_currency`), server field errors, "حفظ المنتج".

## Phase 3 — Categories & price groups (1 PR)

Tree with the **four fixed main categories** (أسنان، صيدلية، بشري، مخابر; rename only, no add/delete — D1) and their subcategories (full CRUD: create/edit/reorder/activate, delete with the "has products" error). Product counts. Price group on main categories (fake until BF-03, enforcement BF-26). `core/pricing`: price groups, the `first`/`second` labels per group (one place, D2), rules + tests.

## Phase 4 — Stock & purchases (2 PRs)

- **4a** Stock page: inventory header (`/reports/inventory`), movements table, single-product stock adjustment (`POST /products/{id}/stock`), barcode/product-code lookup.
- **4b** Purchase invoices (multi-line) on the endpoint shared with the admin mobile app, `GET/POST /purchase-invoices` (D6); built on fakes until its shape is in the collection (BF-02). Saving sets each product's cost to the last purchase cost (server). "فاتورة شراء" from low-stock lands here pre-filled.

## Phase 5 — Invoices & corrections (3 PRs)

- **5a** Invoices table: status, seller, customer search (real); date range and payment status (fake until BF-04).
- **5b** Invoice details (items with each line's price tier `first`/`second` and its label — D4, totals, payments, returns, reissue links) + returns list.
- **5c** Super-admin corrections (D5), on fakes until BF-30/31/32, each with a required reason, no auto-retry, button disabled while pending:
  - "إلغاء الفاتورة": `POST /invoices/{id}/void`; confirm dialog names the invoice and the effect (stock restored, payments voided).
  - "تعديل الفاتورة" (final invoices): edit lines → server preview (`POST /invoices/{id}/revise/preview`) → "حفظ التعديل" (`POST /invoices/{id}/revise`); a new invoice is issued and the old one shows as replaced with a link.
  - "تغيير حالة الدفع": `POST /invoices/{id}/payment-correction` (didn't pay / paid part).
  - Tests: MSW integration for each action incl. 422 and double-click, e2e per flow, visual: dialogs + preview.

## Phase 6 — Customers & debts (2 PRs)

- **6a** Customers table + form (create/edit/delete; roles طالب، طبيب، صيدلي، عموم، مخبر — D3, `lab` fake-only until BF-28), customer page: account balance, open invoices, payments.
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

| #   | Topic               | Decision                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Auth                | **Bearer token** now: the API runs on Railway (`*.up.railway.app` cannot share cookies between subdomains). Move to Sanctum cookie auth when we have our own domain (`api.<domain>` + `admin.<domain>`). `AuthTransport` stays swappable (ADR-0003).                                                                                                                                                                            |
| Q2  | Purchase invoices   | Supplier (name, phone; pick a saved supplier or add a new one), supplier invoice number, date, currency (`usd`\|`syp`), lines (product, quantity, unit cost), notes. Saving increases stock and sets the product's cost to the **last** purchase cost (server side). Past sales keep their stored cost, so old profit never changes. Built on fakes (BF-02); the single-product stock adjustment stays for real data meanwhile. |
| Q3  | Display rounding    | Round **half-up for display only**, on the decimal string (no floats). Never sum rounded values in the UI; every total shown comes from the server. BF-01 is **P1**.                                                                                                                                                                                                                                                            |
| Q4  | Week start          | Saturday, Asia/Damascus.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Q5  | Header range        | KPI cards fixed (today / this week / this month); the range drives the chart, product widgets and workers' table; default = this month.                                                                                                                                                                                                                                                                                         |
| Q6  | Prices before BF-03 | ~~All 5 prices required~~ **Superseded by D2** (two selling prices + cost). The UI never fills prices.                                                                                                                                                                                                                                                                                                                          |
| Q7  | Payments            | Void payment (super admin) + record a payment on a customer's account. Returns / settle / reissue stay in the mobile app.                                                                                                                                                                                                                                                                                                       |
| Q8  | Users               | Only `admin` and `worker` can be created; deactivate instead of delete.                                                                                                                                                                                                                                                                                                                                                         |
| Q9  | Debts badge         | Overdue invoices (`/debts.summary.overdue_invoices`).                                                                                                                                                                                                                                                                                                                                                                           |
| Q10 | Digits              | Latin.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Q11 | Hosting             | Static files under `admin.<domain>` (Nginx) once the domain exists; Cloudflare Pages as alternative.                                                                                                                                                                                                                                                                                                                            |
| Q12 | Reports export      | Print-friendly pages in Phase 9; Excel later if needed.                                                                                                                                                                                                                                                                                                                                                                         |
| Q13 | Inactive products   | Shown with a "غير نشط" pill + active filter (BF-11).                                                                                                                                                                                                                                                                                                                                                                            |
| Q14 | Header search       | 3 parallel searches (products, invoices, customers), grouped; exact invoice number opens it.                                                                                                                                                                                                                                                                                                                                    |
| Q15 | Backend follow-ups  | Kept in `docs/api_contract.md`; Saleh forwards them to the backend owner.                                                                                                                                                                                                                                                                                                                                                       |

## Decisions (Saleh, 2026-12-17)

| #   | Topic               | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Main categories     | Four **fixed** main categories with `price_group`: أسنان (`dental`), صيدلية (`pharmacy`), بشري (`human`), مخابر (`lab`). They can't be created or deleted, only renamed. Subcategories are full CRUD under them. (BF-03, BF-26)                                                                                                                                                                                                                        |
| D2  | Product prices      | Two selling prices from the API, `prices.first` and `prices.second` (MoneyPair), plus `prices.cost` (super admin only). Labels per price group, defined once in `core/pricing`: dental طالب / طبيب, pharmacy صيدلي / عموم, human طبيب / عموم, lab جملة / مفرق. The product form asks for the group's two prices + cost. Cost is called **"سعر التكلفة"** everywhere. (BF-29)                                                                           |
| D3  | Customer roles      | `student`, `doctor`, `pharmacist`, `public`, + `lab` ("مخبر"). (BF-28)                                                                                                                                                                                                                                                                                                                                                                                 |
| D4  | Invoice lines       | Each line has `price_tier: first \| second`. (BF-29)                                                                                                                                                                                                                                                                                                                                                                                                   |
| D5  | Invoice corrections | Super admin can: void ("إلغاء الفاتورة", `POST /invoices/{id}/void {reason}`: restores stock, voids payments; confirm names the invoice and the effect); revise a final invoice ("تعديل الفاتورة", `POST /invoices/{id}/revise {items, reason}` after a server preview: new invoice issued, old one replaced); correct payment ("تغيير حالة الدفع", `POST /invoices/{id}/payment-correction {paid_amount, currency, reason}`). (BF-30/31/32, Phase 5c) |
| D6  | Purchase invoices   | Shared endpoint `GET/POST /purchase-invoices` (also used by the admin mobile app). Saving sets the product cost to the last purchase cost. Fields as Q2. (BF-02)                                                                                                                                                                                                                                                                                       |
| D7  | SYP rounding        | The server rounds product unit prices in SYP to the nearest 10 (units digit < 5 down, ≥ 5 up); lines and totals come from those prices. The dashboard shows server values only. (BF-27)                                                                                                                                                                                                                                                                |
| D8  | "تعديلات السعر"     | Stays BF-06: count of price edits on invoices, from the server. The 25 % discount warning is mobile-only and not logged.                                                                                                                                                                                                                                                                                                                               |

## Notes

- Package versions were checked on npm on 2026-12-16 (ADR-0001). TypeScript and ESLint stay one major back (6.0.3 / 9.39.5) because typescript-eslint and jsx-a11y don't support the newest majors yet.
- Things the collection **does** have that were expected to be missing: profit in `sales-series` and most-profitable products (`top-products?sort=profit`).
