# API contract — Super Admin dashboard

Source of truth: the Postman collection **"Medical Warehouse API Copy 2"** (shared by Saleh, 2026-12-16).
This file lists only what the dashboard uses, the page/widget that uses it, and every gap.

`scripts/check-endpoints.mjs` fails CI if code calls a path that is not written here (in backticks, as `METHOD /path`).
Paths are relative to `VITE_API_BASE_URL` (Postman: `http://127.0.0.1:8000/api/v1`). Path params are written `{id}`.

Legend: **[real]** in the collection · **[fake-only]** not in the collection, served by the fake API until the backend adds it (see [Backend follow-ups](#backend-follow-ups)).

**Decisions of 2026-12-17** (Saleh, `docs/plan.md` D1–D8) changed categories, prices, customer roles, invoice actions and purchase invoices. Where the collection ("Copy 2") still shows the old shape, the new shape is marked **[fake-only]** and listed as a follow-up; the dashboard is built on the new shape.

---

## 0. Conventions (apply to every endpoint)

### Envelope

Every response, success or error, has exactly 4 keys:

```jsonc
{ "success": true, "code": 200, "message": "تم جلب البيانات بنجاح.", "data": {/* … */} }
```

| Case                             | `data`                                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Object                           | the object                                                                                          |
| Plain list (categories, reports) | an array                                                                                            |
| Paged list                       | `{ items: T[], pagination: { current_page, last_page, per_page, total } }`                          |
| Logout / delete                  | `null`                                                                                              |
| Error                            | `{ error_code, errors? }` or `null` (`errors` = `Record<field, string[]>`, only for field problems) |

- `code` always equals the HTTP status. Decide success by HTTP status + `error_code`, **never** by `message`.
- `message` is Arabic, user-facing; show it as-is. A 500 message is always generic.
- Paged lists accept `page` and `per_page`. Note: `GET /exchange-rates?per_page=15` answered `per_page: 10` in the sample; trust `pagination` from the response, not the request.

### Error codes

| HTTP | `error_code`                                                                    | Dashboard behaviour                                                                         |
| ---- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 422  | `validation_failed`                                                             | Map `errors` to form fields (`setError`); unknown keys (e.g. `category`) → form-level alert |
| 401  | `invalid_credentials`                                                           | Login form only: "wrong email/password" (server message)                                    |
| 401  | `unauthenticated`                                                               | Clear session → `/login`                                                                    |
| 403  | `forbidden`                                                                     | Inline "no permission" state (server message)                                               |
| 404  | `not_found`, `product_not_found`                                                | Not-found state with a back link                                                            |
| 404  | `draft_not_found`                                                               | Not used by the dashboard (sale cart only)                                                  |
| 422  | `insufficient_stock`, `below_cost`, `customer_required`, `return_window_closed` | Not expected from dashboard flows; shown as form-level alert if they appear                 |
| 429  | `too_many_requests`                                                             | Show message; login is throttled to 5/min                                                   |
| 503  | `service_busy`                                                                  | Error state with retry                                                                      |
| 500  | `server_error`                                                                  | Error state with retry                                                                      |

Any other / missing `error_code`, a non-JSON body, or a body that fails the zod schema → `ApiError{ kind: 'invalid_response' }` (never a crash).
Network failure / timeout → `ApiError{ kind: 'network' }` + offline banner. Only **GET** is retried (timeouts, 5xx, max 2, backoff). POST/PUT/PATCH/DELETE are never retried.

### Money

- Every amount is a **MoneyPair** `{ usd, syp }`. The server sends them as **JSON numbers**, e.g. `{"usd": 57.8556, "syp": 7694}`, `{"usd": 80.86, "syp": 10753.79}`, `{"usd": 1.0526, "syp": 140}`.
- Observed precision: USD up to **4 decimals**, SYP sometimes with **2 decimals** (`10753.79`, `332.5`).
- The client parses the response **text** (JSON.parse reviver with `context.source`) so each amount becomes the exact decimal string the server wrote. No `number` ever carries money. See ADR-0001.
- Display: USD 2 decimals (`$1,903.08`), SYP 0 decimals (`24,740,000 ل.س`). Because the server sends more digits than are displayed, the formatter rounds **half-up, for display only**, on the decimal string (decision Q3). The UI never sums rounded values; every total shown comes from the server. Follow-up BF-01.
- Some money fields are single numbers, not pairs: `overdue_usd` (debts), `allocations[].amount_usd` (payments), `original_amount` + `currency` (invoice payments), `amount` + `currency` (payments). Same exact-decimal parsing.
- **SYP rounding (D7)**: the server rounds every product **unit price in SYP to the nearest 10** (units digit < 5 down, ≥ 5 up, e.g. `7694 → 7690`, `7695 → 7700`). Invoice lines and totals are computed from those prices **on the server**. The dashboard never rounds or recomputes them; it shows the values it receives (BF-27).
- `margin_percent` (e.g. `24.31`) is a number computed by the server; shown as `24%`-style text, never recomputed.

### Dates

- Timestamps are ISO 8601 with offset (`2026-12-11T19:59:30+00:00`) **except** `oldest_invoice_at` (`"2026-11-16 11:15:00"`, no zone) — BF-13.
- Plain dates: `YYYY-MM-DD` (`due_date`, `from`, `to`, `period` in sales-series).
- Displayed in `Asia/Damascus`, Arabic Levantine month names (`16 كانون الأول 2026`), Latin digits.

### Enums seen in the collection

| Field                              | Values                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `user.role`                        | `super_admin`, `admin`, `worker`                                                             |
| `customer.role`                    | `student`, `doctor`, `pharmacist`, `public`, `lab` (مخبر, D3 — BF-28)                        |
| `price_tier` (invoice line)        | `first`, `second` (D4 — BF-29); the collection still shows `student`…`public` on the invoice |
| `category.price_group` (main only) | `dental`, `pharmacy`, `human`, `lab` (D1 — BF-03)                                            |
| `category.type`                    | `category` (main), `subcategory`                                                             |
| `invoice.status`                   | `draft`, `final`, `replaced`, `cancelled`; `voided` expected after BF-30                     |
| `payment.status`, `payment_status` | `paid`, `partial`, `unpaid`                                                                  |
| `stock_movement.type`              | `purchase` (only value seen — BF-10)                                                         |
| `stock_movement.source`            | `manual` (only value seen)                                                                   |
| `payment.method`                   | `cash` (only value seen)                                                                     |
| `return.settlement`                | `store_credit`, `refund`, debt reduction                                                     |
| `reissue.reason`                   | `return`, `settlement`                                                                       |

Zod schemas accept the listed values and map anything else to `unknown` with the server's `*_label` text, so a new backend enum never crashes a page.

### Headers

- `Accept: application/json`, `Accept-Language: ar`.
- Bearer mode: `Authorization: Bearer <token>`. Cookie mode: `withCredentials` + `X-XSRF-TOKEN` (see ADR-0003).

---

## 1. Auth

### `POST /auth/login` [real] — Login page

Body `{ email, password }`.
200 → `data: { token, token_type: "Bearer", user: User }`.
401 `invalid_credentials`, 422 `validation_failed`, 429 `too_many_requests`.
After success: if `user.role !== "super_admin"` → call `POST /auth/logout` with that token, discard it, show **"هذه اللوحة مخصصة للمدير العام فقط"**.

`User = { id, name, email, phone, role, role_label, is_active }`

### `GET /auth/me` [real] — App start (session restore), sidebar user card

200 → `User`. 401 `unauthenticated` → login. Same role check as login.

### `POST /auth/logout` [real] — Sidebar logout button, non-super-admin rejection

200 → `data: null`. Session is cleared locally whatever the result.

---

## 2. Exchange rate

### `GET /exchange-rates/current` [real] — Header/KPI rate card, product form (SYP preview label)

`data: { usd_to_syp, currency: "SYP" }`.

### `POST /exchange-rates` [real] — "تعديل السعر" dialog (overview rate card, exchange-rate page)

Body `{ usd_to_syp }` (> 0). 201 → `ExchangeRate`. The message explains that product prices and open drafts were repriced; show it in the success toast.
On success invalidate: rate, dashboard, products, exchange-rate history.

### `GET /exchange-rates` [real] — Exchange-rate page (history table), overview "سعر الدولار" chart + latest changes

Query `page, per_page`. Paged `ExchangeRate[]`, newest first.
`ExchangeRate = { id, usd_to_syp, set_by: { id, name }, created_at }`
Overview chart needs the last 30 days: no date filter exists, so the client pages until `created_at` < today−30 (max 3 pages) — BF-08. The "+600 خلال الشهر" delta is BF-09.

---

## 3. Categories

### `GET /categories?tree=1` [real] — Categories page (tree), product form category picker, product filters

`data: Category[]` main categories with `subcategories[]`, each with `products_count`.
`Category = { id, name, type, parent_id, parent?: {id,name}|null, description, sort_order, is_active, products_count, subcategories?, created_at }`
`price_group` (`dental | pharmacy | human | lab`) is **not sent** — BF-03.

**Fixed main categories (D1).** There are exactly four main categories, each with its price group: **أسنان** (`dental`), **صيدلية** (`pharmacy`), **بشري** (`human`), **مخابر** (`lab`). The dashboard can **rename** them (and edit description / sort order) but never creates or deletes a main category: there is no "add main category" action and no delete button on a main row. Subcategories have full CRUD under them. The server should enforce this too (BF-26).

### `GET /categories?parent_id={id}` [real] — (only if the tree gets large; `parent_id=0` = main only)

### `GET /categories/{id}` [real] — Category edit dialog

### `POST /categories` [real] — "إضافة فئة"

Body `{ name, description?, sort_order?, parent_id }`. The dashboard always sends `parent_id` (subcategories only, D1). 201 → `Category`.

### `PUT /categories/{id}` [real] — "حفظ الفئة"

Body `{ name, parent_id?, description?, sort_order, is_active }`. On a main category only `name`, `description`, `sort_order` are editable (no `parent_id`, no deactivation).

### `DELETE /categories/{id}` [real] — "حذف الفئة"

Subcategories only (D1). 422 `validation_failed` with `errors.category` when it has products → show as dialog alert.

---

## 4. Products & stock

### `GET /products` [real] — Products page table, low-stock widget, purchase-invoice product picker

Query: `page, per_page, search` (name / product_code / barcode / manufacturer), `category_id` (main includes subs), `manufacturer`, `low_stock` (0/1), `price_tier`.
Paged `Product[]`.
**Two selling prices (D2).** `first` and `second` mean different things per price group; their labels live in one place (`core/pricing`):

| `price_group` | `first` | `second` |
| ------------- | ------- | -------- |
| `dental`      | طالب    | طبيب     |
| `pharmacy`    | صيدلي   | عموم     |
| `human`       | طبيب    | عموم     |
| `lab`         | جملة    | مفرق     |

`prices.cost` is labelled **"سعر التكلفة"** everywhere (never "جملة", which is now the lab group's first price).

Missing for a server-side table: `sort`/`direction`, `is_active` filter — BF-11. Whether `prices.cost` is present in the list for super admin is not shown in the sample — BF-12.

```ts
Product = {
  id, name, product_code, manufacturer, barcode|null, description|null, image_url|null,
  category: { id, name, parent: {id,name}|null },
  // Collection "Copy 2": prices: { cost?, student, doctor, pharmacist, public }.
  // Decided shape (D2, BF-29) — what the dashboard is built on:
  prices: { first: MoneyPair, second: MoneyPair, cost?: MoneyPair /* super admin only */ },
  price?: { tier, tier_label, usd, syp }   // only with price_tier=
  stock_quantity, min_stock_alert, is_low_stock, is_active, created_at
}
```

### `GET /products/{id}` [real] — Product edit page

Super admin gets `prices.cost`. 404 `product_not_found`.

### `GET /products/barcode/{code}` [real] — Purchase invoice / stock adjust: scan a barcode or type a product_code

Same `Product`. 404 `product_not_found` → "منتج غير موجود، أضفه أولاً".

### `POST /products` [real] — "حفظ المنتج" (new)

`multipart/form-data` (needed for `image`): `name, product_code?` (auto `P-00027` when empty), `manufacturer, category_id, barcode?, price_currency (usd|syp), cost_price, first_price, second_price, initial_stock?, min_stock_alert?, image?`.
The collection still takes `student_price, doctor_price, pharmacist_price, public_price`; `first_price` / `second_price` are **[fake-only]** until BF-29. The form asks for the category group's two prices (labelled as above) + "سعر التكلفة".
Prices sent as the exact decimal strings typed by the user; with `price_currency=syp` the **server** converts. 201 → `Product`.
422 field errors: `product_code` (duplicate), `*_price` (required).

### `PUT /products/{id}` [real] — "حفظ المنتج" (edit)

JSON: `name, product_code, manufacturer, category_id, cost_price, first_price, second_price, min_stock_alert, is_active` (+ `price_currency`?). Same BF-29 note as above. Changing the image is not covered — BF-14.

### `DELETE /products/{id}` [real] — "حذف المنتج" (with confirmation naming the product). 200 `data: null`.

### `POST /products/{id}/stock` [real] — Stock adjustment dialog; today also the only way to record a purchase

Body `{ quantity, type: "purchase", note? }`. 201 → `StockMovement`. Other `type` values and negative quantities are not documented — BF-10. Purchases with several lines go through purchase invoices (below).

### `GET /purchase-invoices` [fake-only] — Stock & purchases: purchase invoices list

Shared with the admin mobile app (D6). Not in collection "Copy 2" — BF-02 asks for the shape to be documented. Expected query `page, per_page, supplier_id?, from?, to?`; paged `PurchaseInvoice[]`.

### `GET /purchase-invoices/{id}` [fake-only] — Purchase invoice details

### `POST /purchase-invoices` [fake-only] — "حفظ فاتورة الشراء"

Body (decision Q2): `{ supplier_id | supplier: { name, phone }, supplier_invoice_number, date, currency: usd|syp, items: [{ product_id, quantity, unit_cost }], notes? }`. Unit costs are sent as the exact decimal strings typed. Saving increases stock and sets each product's cost to the **last** purchase cost (server side); past sales keep their stored cost. Totals come from the server.

### `GET /suppliers` [fake-only] — Supplier picker in the purchase invoice form

### `POST /suppliers` [fake-only] — "إضافة مورّد" inside the purchase invoice form

### `GET /stock-movements` [real] — Stock page (movements table), product page history

Query `product_id?, page, per_page`. Paged `StockMovement[]`.
`StockMovement = { id, product: {id,name,stock_quantity}, user: {id,name}, quantity, type, source, invoice_id|null, note|null, created_at }`

---

## 5. Customers

### `GET /customers` [real] — Customers page

Query `page, per_page, search` (name / shop_name / phone), `role`. Paged `Customer[]`.
`Customer = { id, name, shop_name|null, role, role_label, phone, address|null, notes|null, created_at }`
`role`: `student | doctor | pharmacist | public | lab` (`lab` = "مخبر", D3; not in the collection yet — BF-28).

### `GET /customers/{id}` [real] — Customer page header

### `POST /customers` [real] — "حفظ الزبون" (new). Body `{ name, role, shop_name?, phone, address?, notes? }`

### `PUT /customers/{id}` [real] — "حفظ الزبون" (edit)

### `DELETE /customers/{id}` [real] — "حذف الزبون"

### `GET /customers/{id}/account` [real] — Customer page: balance card + open invoices

`data: { customer, invoiced, paid, outstanding_debt, overdue_debt, credit, net_balance: MoneyPair, open_invoices_count, open_invoices: [{ id, invoice_number, finalized_at, due_date, is_overdue, payment_status, total, paid, due }] }`

### `GET /customers/{id}/payments` [real] — Customer page: payments tab

Paged `Payment[]`.

### `POST /customers/{id}/payments` [real] — "تسجيل الدفعة" on the customer page (only if Q7 = yes)

Body `{ amount, currency: usd|syp, method: "cash", note? }`. Server allocates to open invoices (`allocations`).

---

## 6. Invoices

### `GET /invoices` [real] — Invoices page

Query documented: `page, per_page, status, customer_name` (name + shop name), `search` (also invoice number), `seller_id`.
Paged `InvoiceSummary[]` (= `Invoice` without `items`, `payments`).
Missing filters: `from`/`to` date range, `payment_status` — BF-04.

### `GET /invoices/{id}` [real] — Invoice details page / drawer

```ts
Invoice = {
  id, invoice_number, status, status_label, price_tier, price_tier_label, exchange_rate,
  customer: { id, name, shop_name, role, role_label, phone } | null,
  seller: { id, name },
  totals: { real: MoneyPair, adjusted: MoneyPair },
  payment: { status, paid: MoneyPair, due: MoneyPair, summary, due_date|null, is_overdue },
  returns: { window_days, deadline, is_window_open, returned: MoneyPair },
  reissue: { reason, reason_label, replaces: {…}|null, replaced_by: {…}|null },
  notes, items: InvoiceItem[], payments: InvoicePayment[], finalized_at, created_at
}
InvoiceItem = { id, product_id, product_name, quantity, returned_quantity, returnable_quantity,
  price_tier: "first" | "second",   // D4, BF-29 (collection: one price_tier on the invoice)
  real_unit_price, adjusted_unit_price, real_line_total, adjusted_line_total: MoneyPair }
InvoicePayment = { payment_id, amount: MoneyPair, currency, original_amount, method, paid_at, is_voided }
```

Line cost / line profit is not exposed — BF-15 (needed only if the invoice page should show profit).

### `GET /invoices/number/{invoice_number}` [real] — Header search: exact invoice number → open invoice

### `GET /invoices/{id}/returns` [real] — Invoice page: returns tab

### `GET /returns` [real] — Invoices page: "المرتجعات" tab

`Return = { id, return_number, invoice: {id, invoice_number}, customer, processed_by, total: MoneyPair, settlement: { debt_reduced, store_credit: MoneyPair, refund: { usd, currency, amount, method } }, deferred, reissued_invoice_id, reason, window_overridden, returned_at, items: [{ invoice_item_id, product_id, product_name, quantity, restocked, unit_price, line_total }] }`

### Invoice corrections (super admin, D5)

Invoices are no longer read-only for the super admin. All three actions need a **reason**, are never retried automatically, disable their button while pending, and refresh the invoice, the customer's account and the debts views afterwards. Not in collection "Copy 2" — BF-30, BF-31, BF-32.

### `POST /invoices/{id}/void` [fake-only] — "إلغاء الفاتورة"

Body `{ reason }`. Server restores the stock of every line and voids the invoice's payments; status becomes `voided`. The confirm dialog names the invoice and the effect: "إلغاء الفاتورة رقم {number}؟ ستعود الكميات إلى المخزون وتُلغى الدفعات المسجلة عليها." (destructive button "إلغاء الفاتورة"). Different from the mobile app's `cancel` of a draft.

### `POST /invoices/{id}/revise/preview` [fake-only] — "تعديل الفاتورة": preview before saving

Body `{ items: [{ product_id, quantity, price_tier, unit_price? }], reason }` (same `items` as revise). Returns the new invoice as it would be saved (lines, totals, payment status, stock changes) **without** saving. Proposed shape — BF-31.

### `POST /invoices/{id}/revise` [fake-only] — "تعديل الفاتورة": save

Final invoices only. Body `{ items, reason }`. Issues a **new** invoice; the old one becomes `replaced` (linked through `reissue.replaces` / `reissue.replaced_by`). 201 → new `Invoice`.

### `POST /invoices/{id}/payment-correction` [fake-only] — "تغيير حالة الدفع"

Body `{ paid_amount, currency: usd|syp, reason }`: what the customer really paid on this invoice (0 = didn't pay, part = paid part). Server recomputes `payment.status`, `paid`, `due` and the customer's balance. 200 → `Invoice`.

---

## 7. Payments & debts

### `GET /payments` [real] — Debts page: payments tab

Query `page, per_page, voided` (0/1). Paged `Payment[]`.
`Payment = { id, customer: {id,name}, received_by: {id,name}, currency, amount, value: MoneyPair, exchange_rate, method, note, paid_at, is_voided, voided_at, void_reason, allocations: [{ invoice_id, invoice_number, amount_usd }] }`

### `POST /payments/{id}/void` [real] — "إلغاء الدفعة" (super admin only). Body `{ reason }`.

### `GET /debts` [real] — Sidebar badge (overdue count), Debts page header

Query `sort=amount, page, per_page`.
`data: { summary: { debtors_count, open_invoices, overdue_invoices, total_debt, overdue_debt: MoneyPair }, debtors: Paged<{ customer_id, customer_name, customer_phone, open_invoices, debt: MoneyPair, overdue_usd, oldest_invoice_at }> }`
Sidebar badge = `summary.overdue_invoices` (Q9).

### `GET /reports/debts` [real] — Debts page: invoices with debt

Query `status=unpaid|partial, customer_name, customer_id, seller_id, overdue=1, sort=remaining|oldest|newest, page, per_page`.
`data: { summary: { invoices_count, debtors_count, unpaid_count, partial_count, total, paid, remaining: MoneyPair, summary }, invoices: Paged<{ invoice_id, invoice_number, customer, seller, payment_status, payment_status_label, total, paid, remaining, summary, due_date, is_overdue, finalized_at }> }`

### `GET /reports/debtors` [real] — Overview "أكبر المدينين", Debts page: by customer

Paged `{ customer: {id,name,shop_name,phone}, open_invoices, unpaid_invoices, partial_invoices, total, paid, remaining: MoneyPair, summary, oldest_invoice_at }`.
Sort order is not documented (sample is by remaining desc). The design shows the customer's role ("الفئة") — not in this response (BF-16; the fake API adds `customer.role` and `customer.role_label`, and the UI shows `role_label` or "—").

---

## 8. Reports (super admin)

All take `from`, `to` (`YYYY-MM-DD`, inclusive) unless noted. `ReportRow` (shared shape):
`{ invoices_count, units_sold, revenue, list_revenue, cost: MoneyPair, profit: { from_list_prices, from_price_adjustments, total: MoneyPair }, margin_percent }`

### `GET /reports/dashboard` [real] — Overview KPI row, low-stock widget

`data: { exchange_rate: { usd_to_syp, set_at, set_by }, today: ReportRow, period: ReportRow & {from,to}, returns: {...}, inventory: Inventory, top_products: { by_profit, by_quantity }, low_stock: [] }`
`low_stock` was empty in the sample, so its item shape is unknown — BF-17 (until then the widget uses `GET /products?low_stock=1`).

### `GET /reports/sales-series` [real] — Overview sales + profit chart, Reports page

Query `from, to, group`. Only `group=day` is documented; weekly/monthly need `week|month` — BF-07.
`data: Array<ReportRow & { period: "YYYY-MM-DD" }>` — **profit is included** (`profit.total`). Days with no sales are omitted in the sample; the chart shows them as gaps (filling zeros is formatting, not maths).

### `GET /reports/top-products` [real] — Overview "الأكثر مبيعاً" (`sort=quantity`) and "الأكثر ربحاً" (`sort=profit`), Reports page

Query `from, to, sort (profit|quantity), limit`. `data: Array<ReportRow & { product_id, product_name }>`.
The design also shows a category/group label and a unit ("علبة / قطعة") — BF-16, BF-18.

### `GET /reports/stagnant-products` [fake-only] — Overview "منتجات راكدة" (BF-21)

Query `days` (default 60), `limit`. `data: Array<{ product: Product, stock_quantity, last_sold_at: string|null }>`, oldest sale first; `null` = never sold.

### `GET /reports/sellers` [real] — Overview "أداء العمال هذا الشهر", Reports page

`data: Array<ReportRow & { seller_id, seller_name }>`. Missing: share of sales (BF-05), price-edit count (BF-06).

### `GET /reports/customers` [real] — Reports page: top customers. Query `from, to, limit`.

### `GET /reports/inventory` [real] — Stock page header, Reports page

`data: { products_total, products_active, low_stock_count, out_of_stock_count, stock_value: { at_cost, at_pharmacist_price, at_public_price: MoneyPair } }`

---

## 9. Users (super admin)

### `GET /users` [real] — Users page. Query `page, per_page`. Paged `User[]`. Search/role filters not documented (BF-19).

### `GET /users/{id}` [real] — User edit dialog

### `POST /users` [real] — "إضافة مستخدم". Body `{ name, email, password, phone, role }`. Dashboard offers only `admin` and `worker` (Q8).

### `PUT /users/{id}` [real] — "حفظ المستخدم", activate/deactivate toggle (`is_active`). Body `{ name, email, phone, role, is_active }`.

Password reset is not documented — BF-20.

---

## 10. Not used by the dashboard (mobile app only)

`POST /invoices/draft`, `POST /invoices/{id}/items`, `PATCH /invoices/{id}/items/{item}`, `PATCH /invoices/{id}`, `PUT /invoices/{id}/prices`, `POST /invoices/{id}/finalize`, `POST /invoices`, `POST /invoices/{id}/cancel`, `POST /invoices/{id}/items/{item}/return`, `POST /invoices/{id}/returns`, `POST /invoices/{id}/reissue`, `POST /invoices/{id}/payments`, `POST /invoices/{id}/settle`, `POST /customers/{id}/apply-credit`, `POST /products/identify`.

---

## 11. Overview widget → endpoint map

| Widget (design option B)                           | Endpoint(s)                                                                            | Status                                |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------- |
| Rate card "سعر الدولار اليوم" + "تعديل السعر"      | `GET /exchange-rates/current` (or `dashboard.exchange_rate`), `POST /exchange-rates`   | real                                  |
| مبيعات اليوم (USD, SYP, invoice count)             | `GET /reports/dashboard` → `today.revenue`, `today.invoices_count`                     | real                                  |
| مبيعات الأسبوع                                     | `GET /reports/dashboard?from=<week start>&to=<today>` → `period.revenue`               | real (2nd call)                       |
| مبيعات الشهر                                       | `GET /reports/dashboard?from=<month start>&to=<today>` → `period.revenue`              | real                                  |
| صافي ربح الشهر + margin %                          | same call → `period.profit.total`, `period.margin_percent`                             | real                                  |
| Sales + profit chart, daily                        | `GET /reports/sales-series?group=day` → `revenue`, `profit.total`                      | real                                  |
| … weekly / monthly                                 | `group=week                                                                            | month`                                | **BF-07** |
| Chart footer "هذا الأسبوع: … ربح …"                | last item of the series                                                                | real                                  |
| الأكثر مبيعاً (by quantity)                         | `GET /reports/top-products?sort=quantity&limit=4`                                      | real (unit + group label BF-16/18)    |
| الأكثر ربحاً (+ هامش %)                             | `GET /reports/top-products?sort=profit&limit=4`                                        | real                                  |
| منتجات راكدة (60+ days)                            | —                                                                                      | **BF-21**                             |
| الديون total (USD) + debtor count                  | `GET /debts` → `summary.total_debt.usd`, `summary.debtors_count`                       | real                                  |
| Aging bar + 3 buckets (<30, 30–60, >60)            | —                                                                                      | **BF-22**                             |
| أكبر المدينين (customer, role, debt, oldest age)   | `GET /reports/debtors?per_page=4`                                                      | real (role BF-16, date format BF-13)  |
| أداء العمال: invoices, sales value                 | `GET /reports/sellers`                                                                 | real                                  |
| … share of monthly sales %                         | —                                                                                      | **BF-05**                             |
| … price edits count ("تعديلات السعر")              | —                                                                                      | **BF-06** (server count; D8)          |
| تنبيهات المخزون + "فاتورة شراء"                    | `GET /products?low_stock=1&per_page=4` (count = `pagination.total`)                    | real (BF-17)                          |
| سعر الدولار chart (30 days) + latest changes + who | `GET /exchange-rates`                                                                  | real (date filter BF-08, delta BF-09) |
| Header search (product / invoice / customer)       | `GET /products?search=`, `GET /customers?search=`, `GET /invoices?search=` in parallel | real (BF-23 optional)                 |
| Sidebar "الديون" badge                             | `GET /debts` → `summary.overdue_invoices`                                              | real                                  |

---

## Backend follow-ups

Each item is built on the fake API first (marked `[fake-only]` in code and listed in `src/fake/FOLLOW_UPS.ts`), then switched to the real endpoint once the backend ships it. Priority: **P1** blocks a planned page, **P2** blocks part of a widget, **P3** nice to have.

| #     | P   | Need                                                                                                                                                                                                                                                                                                                                                                                                                 | Used by                                                    | Proposed shape                                                                                                                                  |
| ----- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| BF-01 | P1  | Money as **display-ready decimal strings** (USD 2 dp, SYP 0 dp) or a documented precision per field                                                                                                                                                                                                                                                                                                                  | everything                                                 | `{"usd": "57.86", "syp": "7694"}`; today USD has up to 4 dp and SYP up to 2 dp. Until then the UI rounds half-up for display only (decision Q3) |
| BF-02 | P1  | **Purchase invoices** on the endpoint shared with the admin mobile app (D6): supplier (saved or new: name, phone), supplier invoice number, date, currency `usd\|syp`, lines (product, quantity, unit cost), notes; server totals; saving increases stock and sets product cost to the last purchase cost (past sales keep their stored cost). Please add it to the Postman collection with request/response samples | Phase 4                                                    | `GET/POST /purchase-invoices`, `GET /purchase-invoices/{id}`, `GET/POST /suppliers`                                                             |
| BF-03 | P1  | `price_group: "dental" \| "pharmacy" \| "human" \| "lab"` on the four fixed main categories (D1)                                                                                                                                                                                                                                                                                                                     | categories, product form (which labels the two prices get) | field on `Category`                                                                                                                             |
| BF-04 | P1  | Invoice list filters `from`, `to`, `payment_status` (and confirm `seller_id`, `status`), sorting                                                                                                                                                                                                                                                                                                                     | invoices page                                              | query params                                                                                                                                    |
| BF-05 | P2  | Seller share of sales in the period                                                                                                                                                                                                                                                                                                                                                                                  | overview workers table                                     | `share_percent` on `/reports/sellers` rows                                                                                                      |
| BF-06 | P2  | Count of price edits per seller ("تعديلات السعر": invoice lines where adjusted ≠ real), counted by the server. The 25 % discount warning is mobile-only and not logged (D8)                                                                                                                                                                                                                                          | overview workers table                                     | `price_edits_count` on `/reports/sellers` rows                                                                                                  |
| BF-07 | P1  | `group=week\|month` on sales-series (week starts Saturday, Asia/Damascus)                                                                                                                                                                                                                                                                                                                                            | overview chart toggle                                      | same shape, `period` = first day                                                                                                                |
| BF-08 | P3  | `from`/`to` on `GET /exchange-rates`                                                                                                                                                                                                                                                                                                                                                                                 | rate chart (30 days)                                       | query params                                                                                                                                    |
| BF-09 | P3  | Rate change over the period                                                                                                                                                                                                                                                                                                                                                                                          | rate card "+600 خلال الشهر"                                | `change` on `/reports/dashboard.exchange_rate`                                                                                                  |
| BF-10 | P1  | Stock adjustment types and sign: decrease (damaged, expired, count correction), reason                                                                                                                                                                                                                                                                                                                               | stock page                                                 | `type: purchase\|adjustment\|damage\|return…`, signed `quantity`                                                                                |
| BF-11 | P2  | Products list: `sort`, `direction`, `is_active` filter                                                                                                                                                                                                                                                                                                                                                               | products table                                             | query params                                                                                                                                    |
| BF-12 | P1  | Confirm `prices.cost` is in `GET /products` list items for super admin                                                                                                                                                                                                                                                                                                                                               | products table cost column                                 | —                                                                                                                                               |
| BF-13 | P3  | `oldest_invoice_at` as ISO 8601 with offset                                                                                                                                                                                                                                                                                                                                                                          | debtors widget                                             | —                                                                                                                                               |
| BF-14 | P2  | Update product image (multipart on update: `POST /products/{id}` with `_method=PUT`, or a separate image endpoint), and remove image                                                                                                                                                                                                                                                                                 | product form                                               | —                                                                                                                                               |
| BF-15 | P3  | Line cost / profit on invoice details (super admin)                                                                                                                                                                                                                                                                                                                                                                  | invoice page                                               | `unit_cost`, `line_profit` on items                                                                                                             |
| BF-16 | P2  | Customer role on debtors; category/price group on top-products                                                                                                                                                                                                                                                                                                                                                       | overview widgets                                           | add fields                                                                                                                                      |
| BF-17 | P3  | Item shape of `reports/dashboard.low_stock`                                                                                                                                                                                                                                                                                                                                                                          | low-stock widget                                           | same as `Product` subset                                                                                                                        |
| BF-18 | P3  | Product unit (علبة، قطعة…)                                                                                                                                                                                                                                                                                                                                                                                           | overview product widgets, product form                     | `unit` on `Product`                                                                                                                             |
| BF-19 | P3  | Users list `search`, `role`, `is_active` filters                                                                                                                                                                                                                                                                                                                                                                     | users page                                                 | query params                                                                                                                                    |
| BF-20 | P1  | **Reset a user's password** by super admin                                                                                                                                                                                                                                                                                                                                                                           | users page                                                 | `PUT /users/{id}` accepting `password`, or `POST /users/{id}/password`                                                                          |
| BF-21 | P2  | Stagnant products (no sale for N days) with last sale date                                                                                                                                                                                                                                                                                                                                                           | overview "منتجات راكدة"                                    | `GET /reports/stagnant-products?days=60&limit=` → `{ product, stock_quantity, last_sold_at\|null }`                                             |
| BF-22 | P2  | Debt aging buckets                                                                                                                                                                                                                                                                                                                                                                                                   | overview debts card                                        | `/debts.summary.aging: [{ bucket: "lt30"\|"30to60"\|"gt60", amount: MoneyPair, customers_count, share_percent }]`                               |
| BF-23 | P3  | Optional single global search                                                                                                                                                                                                                                                                                                                                                                                        | header search                                              | `GET /search?q=`                                                                                                                                |
| BF-24 | P1  | Dashboard-domain config: CORS for the dashboard origin, and Sanctum SPA cookie auth if chosen                                                                                                                                                                                                                                                                                                                        | auth                                                       | see ADR-0003                                                                                                                                    |
| BF-25 | P3  | `Idempotency-Key` support on POST                                                                                                                                                                                                                                                                                                                                                                                    | safe retries                                               | header                                                                                                                                          |
| BF-26 | P2  | Enforce the four **fixed main categories** (D1): seed أسنان / صيدلية / بشري / مخابر with their `price_group`; reject creating or deleting a main category (rename allowed)                                                                                                                                                                                                                                           | categories page                                            | 422 `validation_failed` on `POST /categories` without `parent_id` and on `DELETE` of a main category                                            |
| BF-27 | P1  | Document the **SYP rounding** (D7): product unit prices in SYP rounded to the nearest 10 (units digit < 5 down, ≥ 5 up) on the server, at conversion time; invoice lines and totals computed from those prices                                                                                                                                                                                                       | every SYP amount                                           | note in the collection + one example per endpoint                                                                                               |
| BF-28 | P1  | Customer role **`lab`** ("مخبر") (D3)                                                                                                                                                                                                                                                                                                                                                                                | customers page, customer form                              | enum value + `role_label`                                                                                                                       |
| BF-29 | P1  | **Two selling prices** (D2): `prices: { first, second, cost? }` on `Product`; `first_price`, `second_price`, `cost_price` on create/update; `price_tier: "first" \| "second"` on each invoice line (D4)                                                                                                                                                                                                              | products, product form, invoice details                    | fields on `Product`, `InvoiceItem`                                                                                                              |
| BF-30 | P1  | **Void an invoice** (super admin, D5): restores stock, voids its payments, status `voided`                                                                                                                                                                                                                                                                                                                           | invoice details "إلغاء الفاتورة"                           | `POST /invoices/{id}/void` `{ reason }` → `Invoice`                                                                                             |
| BF-31 | P1  | **Revise a final invoice** with a server **preview** (D5): new invoice issued, old one `replaced`                                                                                                                                                                                                                                                                                                                    | invoice details "تعديل الفاتورة"                           | `POST /invoices/{id}/revise/preview` and `POST /invoices/{id}/revise`, body `{ items, reason }`                                                 |
| BF-32 | P1  | **Payment correction** (D5): set what the customer really paid on an invoice (none / part)                                                                                                                                                                                                                                                                                                                           | invoice details "تغيير حالة الدفع"                         | `POST /invoices/{id}/payment-correction` `{ paid_amount, currency, reason }` → `Invoice`                                                        |
