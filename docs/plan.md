# Delivery plan — Super Admin dashboard

Status: **proposed, waiting for Saleh's approval.** No app code until approved.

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
- **1c** Debts card (total, biggest debtors real; aging buckets fake until BF-22), workers' performance (real counts/sales; share and price edits fake until BF-05/06), rate history chart + latest changes.
- Visual: full overview matching `docs/design/dashboard-overview-option-b.png`; plus loading/empty/error variants.

## Phase 2 — Products & prices (2 PRs)

- **2a** Products table: server pagination, search, category/manufacturer/low-stock filters (sort + active filter after BF-11), cost column (BF-12), price group's two prices.
- **2b** Product form (create/edit/delete): image upload (edit image after BF-14), prices in USD or SYP (`price_currency`), server field errors, "حفظ المنتج".

## Phase 3 — Categories & price groups (1 PR)

Tree (main → sub) with product counts, create/edit/reorder/activate, delete with the "has products" error, price group on main categories (fake until BF-03), `core/pricing` rules + tests.

## Phase 4 — Stock & purchases (2 PRs)

- **4a** Stock page: inventory header (`/reports/inventory`), movements table, single-product stock adjustment (`POST /products/{id}/stock`), barcode/product-code lookup.
- **4b** Purchase invoices (multi-line) on fakes until BF-02; "فاتورة شراء" from low-stock lands here pre-filled.

## Phase 5 — Invoices, read only (2 PRs)

- **5a** Invoices table: status, seller, customer search (real); date range and payment status (fake until BF-04).
- **5b** Invoice details (items, totals, payments, returns, reissue links) + returns list.

## Phase 6 — Customers & debts (2 PRs)

- **6a** Customers table + form (create/edit/delete), customer page: account balance, open invoices, payments.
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

## Questions (with my recommended answer)

| # | Question | Recommended answer |
|---|---|---|
| Q1 | Can the Laravel backend be configured for **SPA cookie auth**, and on which domains will the dashboard and API live? | Ship Phase 0 with bearer token (works today). Switch to cookies once the API and dashboard share a parent domain (e.g. `api.` + `admin.`) and the backend applies the ADR-0003 list. |
| Q2 | **Purchase invoices** have no endpoint (only single-product `POST /products/{id}/stock`). What should one contain? | Supplier name, supplier invoice number, date, lines (product, quantity, unit cost in USD or SYP), notes. Saving updates stock and the product's cost on the server. Build on fakes (BF-02) and use the single-product adjustment for real data meanwhile. |
| Q3 | The server sends more digits than we display (USD `57.8556`, SYP `10753.79`). OK to **round half-up for display only**? | Yes, display only, on the decimal string (no floats), and ask the backend to send display-ready decimal strings (BF-01). |
| Q4 | Which day does **"this week"** start? | Saturday (Syrian work week), Asia/Damascus. Week = Saturday → today. |
| Q5 | The header has a range picker ("آخر 30 يوماً"). What does it drive? | KPI cards stay fixed (today / this week / this month). The range drives the chart, product widgets and workers' table. Default = this month. |
| Q6 | Until the backend sends `price_group` (BF-03), which prices does the product form require? | The API requires all 4 prices + cost, so the form keeps all 5 required, but shows the category's 2 group prices first and highlights them. The UI never fills prices automatically. |
| Q7 | Payments: should the dashboard **record payments** and **void** them, or only read? | Void payment (super admin only) + record a payment on a customer's account ("تسجيل الدفعة"). Returns, settle and reissue stay in the mobile app. |
| Q8 | Users: can the super admin create **other super admins** or delete users? | No: only `admin` and `worker`; deactivate instead of delete (no delete endpoint). |
| Q9 | The "الديون" sidebar badge counts what? | Overdue invoices (`/debts.summary.overdue_invoices`). |
| Q10 | Digits: Latin (`1,903.08`, as in the design) or Arabic-Indic (`١٬٩٠٣٫٠٨`)? | Latin, as in the approved design. |
| Q11 | Hosting for the dashboard? | Static files on the same server as Laravel under `admin.<domain>` (Nginx), so cookie auth becomes possible. Alternative: Cloudflare Pages. |
| Q12 | Do reports need **export** (Excel/PDF) or printing? | Print-friendly pages in Phase 9; Excel export later only if you need it (would add a package). |
| Q13 | Are **inactive products** shown in the products table? | Yes, with a "غير نشط" pill and an active/inactive filter (needs BF-11). |
| Q14 | Header search: products, invoices and customers together? | Yes: 3 parallel searches, grouped results; an exact invoice number opens it directly. |
| Q15 | Who receives the **Backend follow-ups** list? | I keep it in `docs/api_contract.md`; you forward it to the backend owner. The P1 items (BF-02, 03, 04, 07, 10, 12, 20, 24) block parts of Phases 1–7 on real data. |

## Notes

- Package versions were checked on npm on 2026-12-16 (ADR-0001). TypeScript and ESLint stay one major back (6.0.3 / 9.39.5) because typescript-eslint and jsx-a11y don't support the newest majors yet.
- Things the collection **does** have that were expected to be missing: profit in `sales-series` and most-profitable products (`top-products?sort=profit`).
