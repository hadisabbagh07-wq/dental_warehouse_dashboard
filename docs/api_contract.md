# API contract — Super Admin dashboard

Source of truth: the Postman collection **"Medical Warehouse API"**, export **v12** (`MedicalWarehouse-Full-API (12).json`, 114 requests, shared by Saleh on 2026-12-21). It replaces "Copy 2". The collection file is **not** committed (it holds sample tokens).
This file lists only what the dashboard uses, the page or widget that uses it, and every gap.

`scripts/check-endpoints.mjs` fails CI if code calls a path that is not written here (in backticks, as `METHOD /path`).
Paths are relative to `VITE_API_BASE_URL` (Postman: `http://127.0.0.1:8000/api/v1`). Path params are written `{id}`.

Legend: **[real]** in v12 · **[fake-only]** not in v12: the fake API serves it until the backend adds it (see [Backend follow-ups](#backend-follow-ups)) · **[target]** a field the dashboard is built on that v12 does not send yet (fake-only too).

Follow-ups shared with the mobile app use the mobile app's numbers and names from `docs/backend_handoff.md` (repo `dental_warehouse`, `main`), written **[n] Name**, e.g. **[10] Customer type and per-line price**. Dashboard-only follow-ups keep their **BF-xx** ids.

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
- Paged lists accept `page` and `per_page`. Trust `pagination` from the response, not the request.

### Error codes

| HTTP | `error_code`                                              | Dashboard behaviour                                                                         |
| ---- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 422  | `validation_failed`                                       | Map `errors` to form fields (`setError`); unknown keys (e.g. `category`) → form-level alert |
| 401  | `invalid_credentials`                                     | Login form only: "wrong email/password" (server message)                                    |
| 401  | `unauthenticated`                                         | Clear session → `/login`                                                                    |
| 403  | `forbidden`                                               | Inline "no permission" state (server message)                                               |
| 403  | `invoice_edit_forbidden`                                  | Not expected (super admin may edit final invoices); form-level alert if it appears          |
| 404  | `not_found`, `product_not_found`                          | Not-found state with a back link                                                            |
| 404  | `draft_not_found`                                         | Not used by the dashboard (sale cart only)                                                  |
| 422  | `insufficient_stock`                                      | Form-level alert (purchase cancel, line edits)                                              |
| 422  | `below_cost`, `customer_required`, `return_window_closed` | Form-level alert if they appear                                                             |
| 429  | `too_many_requests`                                       | Show message; login is throttled to 5/min                                                   |
| 503  | `service_busy`                                            | Error state with retry                                                                      |
| 500  | `server_error`                                            | Error state with retry                                                                      |

Any other / missing `error_code`, a non-JSON body, or a body that fails the zod schema → `ApiError{ kind: 'invalid_response' }` (never a crash).
Network failure / timeout → `ApiError{ kind: 'network' }` + offline banner. Only **GET** is retried (timeouts, 5xx, max 2, backoff). POST/PUT/PATCH/DELETE are never retried (no `Idempotency-Key` yet: handoff "Also open").

### Money

- Every amount is a **MoneyPair** `{ usd, syp }` sent as **JSON numbers**, e.g. `{"usd": 57.8556, "syp": 7710}`.
- Observed precision: USD up to **4 decimals** (**[9] USD with 2 decimals**), SYP sometimes with **2 decimals** after a super-admin edit (`7716.55`, **[4] Paid SYP stays as paid**).
- The client parses the response **text** so each amount becomes the exact decimal string the server wrote. No `number` ever carries money (ADR-0001).
- Display: USD 2 decimals (`$1,903.08`), SYP 0 decimals (`24,740,000 ل.س`), **half-up on the decimal string, display only**. The UI never sums rounded values; every total shown comes from the server (BF-01).
- Single-number money fields: `overdue_usd` (debts), `allocations[].amount_usd`, `original_amount` + `currency` (invoice payments), `amount` + `currency` (payments), `exchange_rate`. Same exact-decimal parsing.
- **SYP rounding**: the server rounds every product unit price in SYP to the nearest 10 (v12 description: `396 → 400`, `392 → 390`); SYP totals are sums of rounded lines. v12 still has `665` on one product: **[5] SYP product prices rounded to 10**. The dashboard never rounds or recomputes.
- `margin_percent` (e.g. `24.31`) is computed by the server; shown as `24%`, never recomputed.

### Dates

- Timestamps are ISO 8601 with offset (`2026-12-11T19:59:30+00:00`) **except** `oldest_invoice_at` (`"2026-11-16 11:15:00"`, no zone) — BF-13.
- Plain dates: `YYYY-MM-DD` (`due_date`, `purchased_at`, `from`, `to`, `period`).
- Displayed in `Asia/Damascus`, Arabic Levantine month names (`16 كانون الأول 2026`), Latin digits.

### Enums in v12

| Field                              | Values                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user.role`                        | `super_admin`, `admin`, `worker`                                                                                                                                                                                                                                                                                                                |
| `category.key` (main only)         | `human`, `labs`, `dental`, `pharmacists`, `braces`, `medical_devices`; `null` on subcategories                                                                                                                                                                                                                                                  |
| `category.type`                    | `category` (main), `subcategory`                                                                                                                                                                                                                                                                                                                |
| `price_tier`                       | `first`, `second`. Per line = the seller's choice (**[target]**, [10]); on the customer and the invoice v12 still sends it, the dashboard ignores it                                                                                                                                                                                            |
| `invoice.status`                   | `draft`, `final`, `replaced`, `cancelled`                                                                                                                                                                                                                                                                                                       |
| `payment.status`, `payment_status` | `paid`, `unpaid`, `partial` (a debt paid in part, the normal state between installments). Never offered as a choice on a sale or in "تغيير حالة الدفع" ([3]). The dashboard shows `partial` as "مدفوعة جزئياً" (Saleh's wording, as in the mobile app; v12's `payment_status_label` says "دفعة جزئية", BF-40) next to the server's own `summary` |
| `payment.method`                   | `cash`, `card`, `bank_transfer`                                                                                                                                                                                                                                                                                                                 |
| `purchase.status`                  | `final` ("مُدخلة للمستودع"), `cancelled`                                                                                                                                                                                                                                                                                                         |
| `stock_movement.type`              | `purchase`, `sale` (others: BF-10)                                                                                                                                                                                                                                                                                                              |
| `stock_movement.source`            | `manual`, `purchase`, `invoice`                                                                                                                                                                                                                                                                                                                 |
| `return.settlement`                | `store_credit`, `refund`, debt reduction                                                                                                                                                                                                                                                                                                        |
| `reissue.reason`                   | `return`, `settlement`                                                                                                                                                                                                                                                                                                                          |

Zod schemas accept the listed values and map anything else to `unknown` with the server's `*_label` text, so a new backend enum never crashes a page.

### Headers

- `Accept: application/json`, `Accept-Language: ar`.
- Bearer mode: `Authorization: Bearer <token>`. Cookie mode: `withCredentials` + `X-XSRF-TOKEN` (ADR-0003, BF-24).

### Roles (v12, 2026-12-17)

- **worker**: customers (list/add), products (browse), sell cash or debt.
- **admin**: + products, stock, purchase invoices, payments, payment status, returns. Sees prices with the increase only.
- **super_admin**: everything + cost prices, price before increase (`totals.real`, `items[].real_*`), editing final invoices, cancelling purchase invoices, users, reports. The dashboard is for this role only.

---

## 1. Auth

### `POST /auth/login` [real] — Login page

Body `{ email, password }`. 200 → `data: { token, token_type: "Bearer", user: User }`.
401 `invalid_credentials`, 422 `validation_failed`, 429 `too_many_requests`.
After success: if `user.role !== "super_admin"` → `POST /auth/logout` with that token, discard it, show **"هذه اللوحة مخصصة للمدير العام فقط"**.

`User = { id, name, email, phone, role, role_label, is_active }`

### `GET /auth/me` [real] — App start (session restore), sidebar user card

200 → `User`. 401 `unauthenticated` → login. Same role check as login.

### `POST /auth/logout` [real] — Sidebar logout button, non-super-admin rejection

200 → `data: null`. Session is cleared locally whatever the result.

---

## 2. Exchange rate

### `GET /exchange-rates/current` [real] — Rate card, product form (SYP preview label)

`data: { usd_to_syp, currency: "SYP" }`.

### `POST /exchange-rates` [real] — "تعديل السعر" dialog

Body `{ usd_to_syp }` (> 0), the rate exactly as typed. 201 → `ExchangeRate`. Two steps in the dialog (overview card and rate page, `core/ui/rate-change-dialog`): type the rate, then confirm "old → new" and that the server reprices every SYP price and open drafts (final invoices keep theirs); only the confirm sends. The message explains the repricing; show it in the success toast. A 422 on `usd_to_syp` goes back to the field. On success invalidate every cached server query.

### `GET /exchange-rates` [real] — Rate page (history), overview "سعر الدولار" card

Query `page, per_page`. Paged `ExchangeRate[]`, newest first. `ExchangeRate = { id, usd_to_syp, set_by: { id, name } | null, created_at }`. The rate page (`/exchange-rates`, opened from the overview "سعر الدولار" card's "السجل الكامل") lists every change 15 per page (when, rate, who) and charts the last 90 days from the same endpoint.
No date filter: the client pages back until it finds a rate older than 30 days (max 3 pages) — BF-08. The change pill uses `exchange_rate.change` on the dashboard — BF-09.

---

## 3. Categories

Six **fixed main categories**, each with a `key` that never changes: `human` بشري · `labs` مخابر · `dental` أسنان · `pharmacists` صيادلة · `braces` مشدات · `medical_devices` أجهزة طبية. Main categories are edited only for **name, description, sort order and active** (Saleh, 2026-12-22): the dashboard never offers "add main category", delete or move on a main category, and each one shows the two price names of its key (`core/pricing`). v12 still lets a client create a main category with `key: null`: **[7] Fixed main categories**. Subcategories (`key: null`, two levels only) are full CRUD. The main key of a subcategory is `parent.key`.

`Category = { id, key|null, name, type, parent_id|null, parent?: { id, key, name }|null, description|null, sort_order, is_active, products_count, subcategories?, created_at }`

### `GET /categories?tree=1` [real] — Categories page (tree), product form category picker, product filters

### `GET /categories?parent_id={id}` [real] — Subcategories of one main category (`parent_id=0` = main only)

### `GET /categories/{id}` [real] — not used (the tree carries every field the edit dialogs need)

### `POST /categories` [real] — "إضافة فئة فرعية"

Body `{ name, parent_id, description?, sort_order? }`. The dashboard always sends `parent_id` (subcategories only). 201 → `Category`.

### `PUT /categories/{id}` [real] — "حفظ الفئة"

Body `{ name, parent_id?, description|null, sort_order, is_active }`. A main category never sends `parent_id`; a subcategory always does (it can move to another main category, and its products follow).

### `DELETE /categories/{id}` [real] — "حذف الفئة"

Subcategories only. 422 `validation_failed` with `errors.category` when it has products → the server's message in the confirm dialog.

---

## 4. Products & stock

### Price names (one table, `core/pricing`)

Two selling prices per product, `prices.first` and `prices.second`, named by the **main category key** of the product (or of the invoice line):

| `key`                                      | `first` | `second` |
| ------------------------------------------ | ------- | -------- |
| `human`                                    | طبيب    | عموم     |
| `dental`                                   | طبيب    | طالب     |
| `labs`                                     | طبيب    | عموم     |
| `pharmacists`, `braces`, `medical_devices` | صيدلي   | عموم     |
| missing or unknown                         | سعر 1   | سعر 2    |

Never show "السعر الأول/الثاني" (v12's `tier_label`). `prices.cost` is always **"سعر التكلفة"** (super admin only), never "جملة". Labs was جملة / مفرق until 22 Dec 2026 (same as the mobile app now). The seller picks first or second on each line; no price is derived from the customer.

### `GET /products` [real] — Products page table, low-stock widget, purchase product picker

Query `page, per_page, search` (name / product_code / barcode / manufacturer, Arabic-normalized), `category_id` (main includes subs) or `category_key`, `manufacturer`, `low_stock` (0/1), `price_tier` (adds `price`). Paged `Product[]`.
Missing: `sort`/`direction`, `is_active` filter — BF-11. The status filter is shown on the fake API only (`is_active=1|0`); on the real API it is hidden until BF-11 ships (`app/capabilities.ts`). Whether list items carry `prices.cost` for the super admin is not shown in v12 — BF-12.

```ts
Product = {
  id, name, product_code, manufacturer, barcode|null, description|null, image_url|null,
  category: { id, key|null, name, parent: { id, key, name }|null },
  prices: { first: MoneyPair, second: MoneyPair, cost?: MoneyPair /* super admin only */ },
  price?: { tier, tier_label, usd, syp },   // only with price_tier=; the dashboard ignores tier_label
  stock_quantity, min_stock_alert, is_low_stock, is_active, created_at
}
```

### `GET /products/{id}` [real] — Product edit page

Super admin gets `prices.cost`. 404 `product_not_found`.

### `GET /products/barcode/{code}` [real] — Purchase form / stock adjust: scan a barcode or type a product_code

### `GET /products/search` [real] — Header search (products), purchase-form product picker

Query `q` (required: 422 without it), `category_key?`, `price_tier?`. Light results without count; exact barcode / code first. `category_key` on each result is **[8] Main category key on lines and search**.

### `POST /products` [real] — "حفظ المنتج" (new)

`multipart/form-data`: `name, product_code?` (auto `P-00027`), `manufacturer, category_id, barcode?, price_currency (usd|syp), cost_price, first_price, second_price, initial_stock?, min_stock_alert?, image?`. Prices are sent as the exact decimal strings typed; with `syp` the **server** converts. 201 → `Product`. 422 field errors (`product_code` duplicate, `*_price` required).

### `PUT /products/{id}` [real] — "حفظ المنتج" (edit)

JSON: `name, product_code, manufacturer, category_id, cost_price, first_price, second_price, min_stock_alert, is_active` (+ `price_currency`). Changing the image is not in v12 — BF-14 (`POST /products/{id}` with `_method=PUT`, [fake-only]).

### `DELETE /products/{id}` [real] — "حذف المنتج" (confirmation names the product). 200 `data: null`.

### `POST /products/{id}/stock` [real] — Stock adjustment dialog

Body `{ quantity, type: "purchase", note? }`. 201 → `StockMovement`. The dashboard's "إضافة كمية" always sends `type: "purchase"` and makes the reason **required**, sent as `note` (Saleh, 2026-12-22). Other types, negative quantities (decrease) and a separate `reason` field: BF-10. Goods bought from a supplier go through purchases (§5).

### `GET /stock-movements` [real] — Stock page (movements), product history

Query `product_id?, page, per_page`. Used on `/stock/{productId}`. Paged `StockMovement[]`.
`StockMovement = { id, product: { id, name, stock_quantity }, user: { id, name }, quantity /* signed: sales are negative */, type, source, invoice_id|null, purchase_invoice_id|null, note|null, created_at }`

---

## 5. Purchases (stock in)

Admin and super admin; worker has no access. Cancelling is super admin only. The super admin sees every cost (`unit_cost`, `line_total`, `total`); hiding them from admin is **[2] Purchase costs hidden from admin** (no effect on the dashboard).

```ts
Purchase = {
  id, purchase_number /* PUR-202612-00001 */, status /* final | cancelled */, status_label,
  supplier_name, supplier_invoice_number|null, purchased_at /* YYYY-MM-DD */, currency, exchange_rate,
  items_count, total_quantity, total: MoneyPair, notes|null, user: { id, name },
  cancelled_by: { id, name }|null, cancelled_at|null, created_at,
  items: [{ id, product_id, product_name, product_code, barcode, quantity, stock_quantity_now,
            unit_cost: MoneyPair, line_total: MoneyPair }]   // items only on show / create
}
```

### `GET /purchases` [real] — Stock & purchases: purchase invoices list

Query `page, per_page, search` (purchase number, supplier, supplier invoice number), `supplier`, `status` (`final|cancelled`), `product_id`, `user_id`, `date_from`, `date_to` (on `purchased_at`). Newest first. Paged `Purchase[]` (without `items`).

### `GET /purchases/{id}` [real] — Purchase invoice details

### `POST /purchases` [real] — "حفظ فاتورة الشراء"

Body `{ supplier_name, supplier_invoice_number?, purchased_at?` (default today, not in the future) `, currency: usd|syp` (all prices of the request) `, update_cost_price?` (default `true`: the product's cost becomes `unit_cost`) `, notes?, items: [{ product_id | barcode, quantity, unit_cost, first_price?, second_price? }] }`.
Prices are the exact decimal strings typed; the form sends `product_id` (lines are picked from `GET /products?search=` or `GET /products/barcode/{code}`), leaves the optional new prices out when empty and refuses 0. 422 keys like `items.2.unit_cost` are mapped to that line. Stock goes up (movement `type=purchase`, `source=purchase`). 201 → `Purchase`; totals come from the server. The supplier is free text (`supplier_name`): there is no suppliers endpoint.

### `POST /purchases/{id}/cancel` [real] — "إلغاء فاتورة الشراء" (super admin)

No body in v12. Removes the purchased quantities from stock again (`422 insufficient_stock` if already sold) and restores the previous cost price if nobody changed it since. The confirmation names the purchase number and the effect. The dashboard lists every line with the quantity it removes; after a refusal (422 / 403, e.g. bought 200 and only 50 left) only "تراجع" stays, the server's message is shown, and nothing is retried.

---

## 6. Customers

v12 `Customer = { id, name, shop_name|null, price_tier: first|second, price_tier_label, phone, address|null, notes|null, created_at }`.
**No customer type** (Saleh, 22 Dec 2026, same as the mobile app): no type field, column, filter or badge. Nothing about price comes from the customer, so v12's `price_tier` / `price_tier_label` are not shown and not sent (the server keeps its default).

### `GET /customers` [real] — Customers page; invoice customer picker (`search`, `per_page=10`)

Query `page, per_page, search` (name / shop_name / phone). Paged `Customer[]`. The dashboard never sends `price_tier`.
**[fake-only] BF-37**: `has_debt=1|0` filter and `debt: MoneyPair` on each list row ("الدين" column), behind `capabilities.customerDebt`.

### `GET /customers/{id}` [real] — Customer page header

### `POST /customers` [real] — "حفظ الزبون" (new). Body `{ name, shop_name?, phone, address?, notes? }` (no `price_tier`)

### `PUT /customers/{id}` [real] — "حفظ الزبون" (edit). Same body.

### `DELETE /customers/{id}` [real] — "حذف الزبون"

The fake API refuses a customer with invoices (`422`, message shown as is, only "تراجع" stays). v12 has no refusal example — BF-38.

### `GET /customers/{id}/account` [real] — Customer page: balance card + open invoices

`data: { customer, invoiced, paid, outstanding_debt, overdue_debt, credit, net_balance: MoneyPair, open_invoices_count, open_invoices: [{ id, invoice_number, finalized_at, due_date, is_overdue, payment_status, total, paid, due }] }`

### `GET /customers/{id}/payments` [real] — Customer page: payments tab. Paged `Payment[]`.

### `POST /customers/{id}/payments` [real] — "تسجيل الدفعة" on the customer page

Body `{ amount, currency: usd|syp, method: cash|card|bank_transfer, note? }`. The server allocates to open invoices (`allocations`).

---

## 7. Invoices

### `GET /invoices` [real] — Invoices page

Query `page, per_page, status, customer_name` (name + shop name), `search` (also invoice number), `seller_id`. Paged `InvoiceSummary[]` (= `Invoice` without `items`, `payments`). Missing: `from`/`to`, `payment_status`, sort — BF-04. The dashboard offers number (`search`), customer, seller (options from `GET /users`) and status (`final|replaced|cancelled`); date range and payment status (`paid|unpaid` only, [3]) are shown only on the fake API until BF-04 ships (`capabilities.invoiceDateAndPaymentFilters`). A cancelled invoice shows no payment pill; `partial` shows the server's `payment.summary`.

### `GET /invoices/{id}` [real] — Invoice details page

```ts
Invoice = {
  id, invoice_number, status, status_label, price_tier, price_tier_label, exchange_rate,
  customer: { id, name, shop_name, price_tier, price_tier_label, phone } | null,
  seller: { id, name },
  totals: { real?: MoneyPair /* super admin */, adjusted: MoneyPair },
  payment: { status, paid: MoneyPair, due: MoneyPair, summary, due_date|null, is_overdue },
  returns: { window_days, deadline, is_window_open, returned: MoneyPair },
  reissue: { reason, reason_label, replaces: {…}|null, replaced_by: {…}|null },
  notes, items: InvoiceItem[], payments: InvoicePayment[], finalized_at, created_at
}
InvoiceItem = { id, product_id, product_name, quantity, returned_quantity, returnable_quantity,
  real_unit_price?, real_line_total?,          // super admin only
  adjusted_unit_price, adjusted_line_total: MoneyPair,
  price_tier?, category_key? }                 // [target]: [10] and [8]
InvoicePayment = { payment_id, amount: MoneyPair, currency, original_amount, method, paid_at, is_voided }
```

A line shows its price name (`core/pricing`, from `category_key` + `price_tier`) only when both fields are present; until [10] and [8] ship, lines show no price name (as in the mobile app). The invoice-level `price_tier` is ignored. Line cost / profit is not exposed — BF-15.

### `GET /invoices/number/{invoice_number}` [real] — Header search: exact invoice number

### `GET /invoices/{id}/returns` [real] — Invoice page: returns tab

### `GET /returns` [real] — Invoices page: "المرتجعات" tab

`Return = { id, return_number, invoice: { id, invoice_number }, customer, processed_by, total: MoneyPair, settlement: { debt_reduced, store_credit: MoneyPair, refund: { usd, currency, amount, method } }, deferred, reissued_invoice_id, reason, window_overridden, returned_at, items: [{ invoice_item_id, product_id, product_name, quantity, restocked, unit_price, line_total }] }`

### Invoice actions (super admin)

Every action below is never retried automatically, disables its button while pending, and refreshes the invoice, the customer's account and the debts views afterwards. **Cancel and every final-invoice edit require a `reason` in the UI** (Saleh, 2026-12-21: super-admin actions must be explainable later). The dashboard sends `reason` in the body; v12 ignores unknown fields, so storing it is **BF-33**. Payment status `unpaid` keeps its own optional `reason`.

### `PATCH /invoices/{id}/payment-status` [real] — "تغيير حالة الدفع"

Final invoices, admin and super admin. Body either
`{ payment_status: "paid", currency: usd|syp, method: cash|card|bank_transfer, note? }` (records one payment for everything still due) or
`{ payment_status: "unpaid", reason? }` (voids the payments recorded on this invoice only: a full debt again).
200 → `Invoice`. 422 when a payment is shared with other invoices or left credit (only the super admin can void it from the payments list; a distinct `error_code` is handoff "Also open"). `unpaid` on a walk-in invoice (no customer) → **[11] A debt needs a customer** (the dashboard never offers it). There is **no partial** status anywhere in the dashboard: **[3] No partial payment**. The dialog offers paid / unpaid as radios: paid is off when nothing is due; unpaid is off on a walk-in invoice ("لا يمكن تحويل فاتورة بلا زبون إلى دين.") and when there is no active payment. The confirmation shows the server's `due` (paid) or `paid` (unpaid).

### `POST /invoices/{id}/cancel` [real] — "إلغاء الفاتورة"

200 → `Invoice` with `status: cancelled`; stock is released. Body `{ reason }` (BF-33). Refused while the invoice has payments (the super admin first voids them with `POST /payments/{id}/void`), and never allowed with returns or once replaced (backend rule, confirmed by Saleh 2026-12-21). When the server refuses, the dashboard shows the server's `message`. Cancelling a final invoice must be super admin only: **[6] Admin can't cancel a final invoice**. The confirmation names the invoice and its effect. The dialog lists the stock each line gives back and the server's total. After a refusal the confirm button stays off; if the invoice still has payments it offers "إلغاء الدفعات": every active payment is voided one by one with the same reason (`POST /payments/{id}/void`, never retried, stops at the first refusal), then the super admin may try the cancel again. v12 has no example of this refusal: BF-36.

### Editing a final invoice (replaces the old revise flow)

After finalize only the super admin edits an invoice (items, prices, customer, notes); others get `403 invoice_edit_forbidden`. Each call returns the whole `Invoice`, totals recomputed by the server. There is no preview step. Dashboard: quantity (per line), remove line ([fake-only], `capabilities.removeInvoiceLine`), "تعديل الأسعار" (all lines, one currency, only changed prices sent exactly as typed) and "تعديل الزبون والملاحظات" are offered on `final` invoices only. Each confirmation names the invoice and states the stock change (a count) and, for a removed line, the server's line total; the new totals always come back from the server.

### `POST /invoices/{id}/items` [real] — "إضافة منتج" on a final invoice. Body `{ product_id | barcode, quantity, reason }`.

### `PATCH /invoices/{id}/items/{item}` [real] — Change a line's quantity. Body `{ quantity, reason }` (per-line `price_tier`: [10]).

### `DELETE /invoices/{id}/items/{item}` [fake-only] — Remove a line

Not in v12 (handoff "Also open": `DELETE /invoices/{id}/items/{item_id}`, answer the whole `Invoice`).

### `PUT /invoices/{id}/prices` [real] — Change unit prices

Body `{ currency: usd|syp, items: [{ id, adjusted_unit_price }], reason }` (exact decimal strings typed). The server may answer `below_cost` for other roles; the super admin may sell below cost.

### `PATCH /invoices/{id}` [real] — Change customer or notes. Body `{ customer_id?, notes?, reason }`.

---

## 8. Payments & debts

### `GET /payments` [real] — Debts page: payments tab

Query `page, per_page, voided` (0/1). Paged `Payment[]`.
`Payment = { id, customer: { id, name }, received_by: { id, name }, currency, amount, value: MoneyPair, exchange_rate, method, note, paid_at, is_voided, voided_at, void_reason, allocations: [{ invoice_id, invoice_number, amount_usd }] }`

### `POST /invoices/{id}/payments` [real] — Debts page → فواتير الدين → "تسجيل دفعة"

Body `{ amount, currency: usd|syp, method: cash|card|bank_transfer, note? }`. 201 → `Payment`. A debt is paid later in one or more payments (installments) or in one full payment, same as the admin mobile app ("no partial payment" is about the sale only, D9 / [3]). The amount field starts at the server's own `remaining.usd` / `remaining.syp` text ("كامل المتبقي" refills it) and is sent exactly as typed; the UI only checks it is > 0. More than the remaining → 422 `validation_failed` with `errors.amount` (v12 example "المبلغ أكبر من المتبقي على الفاتورة (7.94 $ = 1,054.23 ل.س)."), shown under the field. After a part payment the invoice shows the server's new remaining and `partial` ("مدفوعة جزئياً") until it reaches 0. Never retried.

### `POST /payments/{id}/void` [real] — "إلغاء الدفعة" (super admin only). Body `{ reason }`. The dialog names the payment, its customer and the invoices it returns to as debt.

### `GET /debts` [real] — Sidebar badge (overdue count), Debts page header, overview debts card

Query `sort=amount, page, per_page`.
`data: { summary: { debtors_count, open_invoices, overdue_invoices, total_debt, overdue_debt: MoneyPair, aging? /* BF-22, fake-only */ }, debtors: Paged<{ customer_id, customer_name, customer_phone, open_invoices, debt: MoneyPair, overdue_usd, oldest_invoice_at }> }`
Sidebar badge = `summary.overdue_invoices`.

### `GET /reports/debts` [real] — Debts page: invoices with debt

Query `status, customer_name, customer_id, seller_id, overdue=1, sort=remaining|oldest|newest, page, per_page`. v12 still offers `status=partial` and `partial_count`: the dashboard filters on `unpaid` only ([3]).
`data: { summary: { invoices_count, debtors_count, unpaid_count, partial_count, total, paid, remaining: MoneyPair, summary }, invoices: Paged<{ invoice_id, invoice_number, customer, seller, payment_status, payment_status_label, total, paid, remaining, summary, due_date, is_overdue, finalized_at }> }`

### `GET /reports/debtors` [real] — Overview "أكبر المدينين", Debts page: by customer

Paged `{ customer: { id, name, shop_name, phone }, open_invoices, unpaid_invoices, partial_invoices, total, paid, remaining: MoneyPair, summary, oldest_invoice_at }`.
Sorted by remaining, largest first (v12 sample). No customer type column.

---

## 9. Reports (super admin)

Checked 2026-12-21: every v12 example response of the endpoints the overview uses (`/reports/dashboard`, `sales-series`, `top-products`, `sellers`, `/reports/debtors`, `/debts`, `/exchange-rates`, `/exchange-rates/current`, `/auth/me`, `/auth/login`) parses with the dashboard's zod schemas; no field changed.

All take `from`, `to` (`YYYY-MM-DD`, inclusive) unless noted. `ReportRow`:
`{ invoices_count, units_sold, revenue, list_revenue, cost: MoneyPair, profit: { from_list_prices, from_price_adjustments, total: MoneyPair }, margin_percent }`

### `GET /reports/dashboard` [real] — Overview KPI row

`data: { exchange_rate: { usd_to_syp, set_at, set_by /* name */, change? /* BF-09, fake-only */ }, today: ReportRow, period: ReportRow & { from, to }, returns: { returns_count, value, refunded, store_credit, debt_reduced }, inventory: Inventory, top_products: { by_profit, by_quantity }, low_stock: [] }`
`low_stock` was empty in the sample — BF-17 (the widget uses `GET /products?low_stock=1`).

### `GET /reports/sales-series` [real] — Overview sales + profit chart, Reports page

Query `from, to, group`. Only `group=day` is in v12; `week|month` — BF-07. `data: Array<ReportRow & { period }>`; days without sales are omitted.

### `GET /reports/top-products` [real] — Overview "الأكثر مبيعاً" (`sort=quantity`) / "الأكثر ربحاً" (`sort=profit`)

Query `from, to, sort, limit`. `data: Array<ReportRow & { product_id, product_name }>`. Category key and unit: BF-16, BF-18.

### `GET /reports/stagnant-products` [fake-only] — Overview "منتجات راكدة" (BF-21)

Query `days` (default 60), `limit`. `data: Array<{ product: Product, stock_quantity, last_sold_at|null }>`, oldest sale first; never sold last.

### `GET /reports/sellers` [real] — Overview "أداء العمال هذا الشهر"

`data: Array<ReportRow & { seller_id, seller_name }>`. Missing: `share_percent` (BF-05), `price_edits_count` (BF-06).

### `GET /reports/customers` [real] — Reports page: top customers. Query `from, to, limit`. `data: Array<ReportRow & { customer_id, customer_name }>`.

### `GET /reports/categories` [fake-only] — Reports page "الفئات" (BF-41)

Query `from, to`. `data: Array<ReportRow & { category_key: MainCategoryKey | null, category_name }>`: one row per main category (the six keys, sales of its subcategories included), best first. Hidden on the real API (`capabilities.categoryReport`) until BF-41 ships.

### `GET /reports/inventory` [real] — Stock page header, Reports page

`Inventory = { products_total, products_active, low_stock_count, out_of_stock_count, stock_value: { at_cost, at_first_price, at_second_price: MoneyPair } }` (named with `core/pricing` per key where shown).

---

## 10. Users (super admin)

### `GET /users` [real] — Users page; invoices seller filter (`per_page=100`). Query `page, per_page`. Paged `User[]` (`id, name, email, phone, role, role_label, is_active`). Filters: BF-19. 403 `forbidden` for anyone but the super admin.

### `GET /users/{id}` [real] — Not called: the edit dialog uses the list row.

### `POST /users` [real] — "إضافة مستخدم". Body `{ name, email, password, phone, role }`. The dashboard offers `admin` and `worker` only (v12: other roles → 422 "الدور غير صالح."). The first password is typed by the super admin (8+ characters on the form; the server decides).

### `PUT /users/{id}` [real] — "حفظ التعديلات" and "إيقاف / تفعيل الحساب". Body `{ name, email, phone, role, is_active }` (no password): activate/deactivate resends the row as the server sent it with `is_active` flipped. The signed-in super admin is never offered "إيقاف الحساب" on their own row (disabled, tooltip "لا يمكنك إيقاف حسابك"), and their own role is not editable. Whether the server also refuses this is not in v12 — BF-39 (the fake API refuses with 422 `errors.is_active` / `errors.role`). Deactivating must also sign the user out everywhere (BF-39; the fake API rejects a deactivated user's token with 401). Roles are shown as "سوبر أدمن" / "أدمن" / "عامل" by the dashboard, not v12's `role_label` (BF-40).

### `POST /users/{id}/password` [fake-only] — "تغيير كلمة المرور" (BF-20). Body `{ password }`. Shown only on the fake API (`capabilities.resetUserPassword`).

---

## 11. Not used by the dashboard (mobile app only)

`POST /invoices/draft`, `POST /invoices/{id}/finalize`, `POST /invoices`, `POST /invoices/{id}/items/{item}/return`, `POST /invoices/{id}/returns`, `POST /invoices/{id}/reissue`, `POST /invoices/{id}/settle`, `POST /customers/{id}/apply-credit`, `POST /products/identify`. Drafts: **[1] Drafts: seller cancels, drafts expire** (mobile only).

---

## 12. Endpoints of the old contract ("Copy 2" + decisions D1–D8) that are not in v12

| Old endpoint                                 | Now                                                                                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /purchase-invoices`                     | `GET /purchases` [real]                                                                                                                                                                                                        |
| `GET /purchase-invoices/{id}`                | `GET /purchases/{id}` [real]                                                                                                                                                                                                   |
| `POST /purchase-invoices`                    | `POST /purchases` [real]; cancel: `POST /purchases/{id}/cancel`                                                                                                                                                                |
| `GET /suppliers`                             | dropped: supplier is free text `supplier_name`; filter with `GET /purchases?supplier=`                                                                                                                                         |
| `POST /suppliers`                            | dropped: `supplier_name` is sent with each purchase                                                                                                                                                                            |
| `POST /invoices/{id}/void`                   | `POST /invoices/{id}/cancel` [real] (+ [6])                                                                                                                                                                                    |
| `POST /invoices/{id}/revise/preview`         | dropped: no preview; each line edit returns the recomputed `Invoice`                                                                                                                                                           |
| `POST /invoices/{id}/revise`                 | line edits [real]: `POST /invoices/{id}/items`, `PATCH /invoices/{id}/items/{item}`, `PUT /invoices/{id}/prices`, `PATCH /invoices/{id}`; remove a line `DELETE /invoices/{id}/items/{item}` [fake-only] (handoff "Also open") |
| `POST /invoices/{id}/payment-correction`     | `PATCH /invoices/{id}/payment-status` [real] `paid` / `unpaid` (+ [3], [11])                                                                                                                                                   |
| `POST /users/{id}/password`                  | [fake-only], BF-20                                                                                                                                                                                                             |
| `GET /reports/stagnant-products`             | [fake-only], BF-21                                                                                                                                                                                                             |
| `GET /search`                                | dropped: header search uses `GET /products/search`, `GET /customers?search=`, `GET /invoices?search=`                                                                                                                          |
| `POST /products/{id}` (`_method=PUT`, image) | [fake-only], BF-14                                                                                                                                                                                                             |

---

## 13. Overview widget → endpoint map

| Widget (design option B)                       | Endpoint(s)                                                         | Status                          |
| ---------------------------------------------- | ------------------------------------------------------------------- | ------------------------------- |
| Rate card "سعر الدولار اليوم" + "تعديل السعر"  | `GET /exchange-rates/current`, `POST /exchange-rates`               | real                            |
| مبيعات اليوم / الأسبوع / الشهر, صافي ربح الشهر | `GET /reports/dashboard` (week and month ranges)                    | real                            |
| Sales + profit chart, daily                    | `GET /reports/sales-series?group=day`                               | real                            |
| … weekly / monthly                             | `group=week`, `group=month`                                         | **BF-07**                       |
| الأكثر مبيعاً / الأكثر ربحاً                     | `GET /reports/top-products?sort=quantity` / `sort=profit`           | real                            |
| منتجات راكدة                                   | `GET /reports/stagnant-products`                                    | **BF-21**                       |
| تنبيهات المخزون + "فاتورة شراء"                | `GET /products?low_stock=1&per_page=4` (count = `pagination.total`) | real                            |
| الديون total + debtor count                    | `GET /debts` → `summary`                                            | real                            |
| Aging bar + 3 buckets                          | `GET /debts` → `summary.aging`                                      | **BF-22**                       |
| أكبر المدينين                                  | `GET /reports/debtors?per_page=4`                                   | real (BF-13)                    |
| أداء العمال                                    | `GET /reports/sellers`                                              | real (share BF-05, edits BF-06) |
| سعر الدولار (30 days) + latest changes         | `GET /exchange-rates`; change `GET /reports/dashboard`              | real (BF-08, BF-09)             |
| Sidebar "الديون" badge                         | `GET /debts` → `summary.overdue_invoices`                           | real                            |

---

## Backend follow-ups

Each item is built on the fake API first (marked `[fake-only]` / `[target]`, listed in `src/fake/FOLLOW_UPS.ts`), then switched to the real endpoint once the backend ships it.

### Shared with the mobile app (`docs/backend_handoff.md`, names and numbers as there)

| #         | Name (handoff)                                                                | Dashboard impact                                                                                                                                                        |
| --------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [10]      | Customer type and per-line price (HIGH)                                       | **Narrowed 22 Dec 2026:** no customer type; only the per-line `price_tier` the seller picks remains. Invoice lines show their price name only with `items[].price_tier` |
| [1]       | Drafts: seller cancels, drafts expire (HIGH)                                  | None (mobile sale flow)                                                                                                                                                 |
| [4]       | Paid SYP stays as paid                                                        | Invoice and debts pages show server values; SYP decimals appear until fixed                                                                                             |
| [5]       | SYP product prices rounded to 10                                              | Products show server values (`665` until fixed)                                                                                                                         |
| [2]       | Purchase costs hidden from admin                                              | None (super admin sees costs)                                                                                                                                           |
| [3]       | No partial payment at sale                                                    | Sale is full or debt; a debt may be paid in installments; `partial` shown with the server label                                                                         |
| [11]      | A debt needs a customer                                                       | "دين" not offered on walk-in invoices                                                                                                                                   |
| [6]       | Admin can't cancel a final invoice                                            | None (super admin only)                                                                                                                                                 |
| [7]       | Fixed main categories                                                         | No "add main category" in the dashboard                                                                                                                                 |
| [8]       | Main category key on lines and search                                         | Price names on invoice lines and search results                                                                                                                         |
| [9]       | USD with 2 decimals (low)                                                     | Display already rounds half-up (BF-01)                                                                                                                                  |
| Also open | `DELETE /invoices/{id}/items/{item_id}`                                       | Remove a line from a final invoice ([fake-only])                                                                                                                        |
| Also open | `PATCH /invoices/{id}` `{"customer_id": null}`                                | Take the customer off an invoice                                                                                                                                        |
| Also open | `Idempotency-Key` header on money POSTs                                       | Until then nothing but GET is retried                                                                                                                                   |
| Also open | Distinct `error_code` for the shared-payment `422` and `return_window_closed` | Until then the dashboard shows the message                                                                                                                              |

### Dashboard only

Priority: **P1** blocks a planned page, **P2** blocks part of a widget, **P3** nice to have.

| #     | P   | Need                                                                                                                                                                                                                                                                      | Used by                       | Proposed shape                                                                                                                                                                                                          |
| ----- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BF-01 | P1  | Money as display-ready decimal strings or a documented precision per field (see [9], [4])                                                                                                                                                                                 | everything                    | `{"usd": "57.86", "syp": "7694"}`                                                                                                                                                                                       |
| BF-04 | P1  | Invoice list filters `from`, `to`, `payment_status`, sorting                                                                                                                                                                                                              | invoices page                 | query params                                                                                                                                                                                                            |
| BF-05 | P2  | Seller share of sales in the period                                                                                                                                                                                                                                       | overview workers table        | `share_percent` on `/reports/sellers` rows                                                                                                                                                                              |
| BF-06 | P2  | Count of price edits per seller ("تعديلات السعر"), counted by the server                                                                                                                                                                                                  | overview workers table        | `price_edits_count` on `/reports/sellers` rows                                                                                                                                                                          |
| BF-07 | P1  | `group=week\|month` on sales-series (week starts Saturday, Asia/Damascus)                                                                                                                                                                                                 | overview chart toggle         | same shape, `period` = first day                                                                                                                                                                                        |
| BF-08 | P3  | `from`/`to` on `GET /exchange-rates`                                                                                                                                                                                                                                      | rate history (30 days)        | query params                                                                                                                                                                                                            |
| BF-09 | P3  | Rate change over the period                                                                                                                                                                                                                                               | rate history pill             | `change` on `/reports/dashboard.exchange_rate`                                                                                                                                                                          |
| BF-10 | P1  | Stock adjustment types and sign (damaged, expired, count correction), reason                                                                                                                                                                                              | stock page                    | `type: purchase\|adjustment\|damage…`, signed `quantity`                                                                                                                                                                |
| BF-11 | P2  | Products list: `sort`, `direction`, `is_active` filter                                                                                                                                                                                                                    | products table                | query params                                                                                                                                                                                                            |
| BF-12 | P1  | Confirm `prices.cost` is in `GET /products` list items for the super admin                                                                                                                                                                                                | products table cost column    | —                                                                                                                                                                                                                       |
| BF-13 | P3  | `oldest_invoice_at` as ISO 8601 with offset                                                                                                                                                                                                                               | debtors widget                | —                                                                                                                                                                                                                       |
| BF-14 | P2  | Update and remove the product image                                                                                                                                                                                                                                       | product form                  | `POST /products/{id}` multipart with `_method=PUT`                                                                                                                                                                      |
| BF-15 | P3  | Line cost / profit on invoice details (super admin)                                                                                                                                                                                                                       | invoice page                  | `unit_cost`, `line_profit` on items                                                                                                                                                                                     |
| BF-16 | P2  | Main category key on top-products (the customer-type part was dropped on 22 Dec 2026)                                                                                                                                                                                     | overview widgets              | `category_key`                                                                                                                                                                                                          |
| BF-17 | P3  | Item shape of `reports/dashboard.low_stock`                                                                                                                                                                                                                               | low-stock widget              | `Product` subset                                                                                                                                                                                                        |
| BF-18 | P3  | Product unit (علبة، قطعة…)                                                                                                                                                                                                                                                | product widgets, product form | `unit` on `Product`                                                                                                                                                                                                     |
| BF-19 | P3  | Users list `search`, `role`, `is_active` filters                                                                                                                                                                                                                          | users page                    | query params                                                                                                                                                                                                            |
| BF-20 | P1  | Reset a user's password by the super admin                                                                                                                                                                                                                                | users page                    | `POST /users/{id}/password` `{ password }`, or `password` on `PUT /users/{id}`                                                                                                                                          |
| BF-21 | P2  | Stagnant products (no sale for N days) with last sale date                                                                                                                                                                                                                | overview "منتجات راكدة"       | `GET /reports/stagnant-products?days=60&limit=` → `{ product, stock_quantity, last_sold_at }`                                                                                                                           |
| BF-22 | P2  | Debt aging buckets with the server's share of the total                                                                                                                                                                                                                   | overview debts card           | `/debts.summary.aging: [{ bucket: lt30\|30to60\|gt60, amount, customers_count, share_percent }]`                                                                                                                        |
| BF-24 | P1  | Dashboard domain: CORS for the dashboard origin, and Sanctum SPA cookie auth if chosen                                                                                                                                                                                    | auth                          | ADR-0003                                                                                                                                                                                                                |
| BF-33 | P2  | Store the `reason` of a cancel and of each final-invoice line edit (audit trail)                                                                                                                                                                                          | invoice actions (5c)          | `reason` on `POST /invoices/{id}/cancel` and the item / prices / `PATCH /invoices/{id}` bodies, kept in an invoice history                                                                                              |
| BF-34 | P3  | Change only `is_active` on a product (activate / deactivate)                                                                                                                                                                                                              | product page                  | `PATCH /products/{id}` `{ is_active }` → `Product`. Until then the dashboard re-sends every field with the prices in USD exactly as returned                                                                            |
| BF-35 | P2  | Example response for a refused purchase cancel (stock already sold)                                                                                                                                                                                                       | purchase cancel (4b)          | v12 only says `insufficient_stock` in the description. Confirm 422 `error_code=insufficient_stock`, the Arabic `message` naming the product and what is left, and the `errors` key                                      |
| BF-36 | P2  | Example response and a distinct `error_code` for a refused invoice cancel (payments / returns / replaced)                                                                                                                                                                 | invoice cancel (5)            | v12 shows only a successful draft cancel. Proposed: 422 `invoice_has_payments` / `invoice_has_returns` with the Arabic `message`; today the dashboard decides from the invoice's own `payments`, never from the message |
| BF-37 | P2  | Customers list: `has_debt=1\|0` filter and what each customer owes                                                                                                                                                                                                        | customers page (6)            | `?has_debt=`; `debt: MoneyPair` on list rows                                                                                                                                                                            |
| BF-38 | P3  | Example response (and `error_code`) for a refused customer delete (customer has invoices)                                                                                                                                                                                 | customer delete (6)           | v12 shows only a successful delete                                                                                                                                                                                      |
| BF-39 | P1  | Deactivating a user revokes all their tokens at once (a worker signed in on a phone is signed out at the next request: 401); the server refuses a super admin deactivating their own account or changing their own role; the exact error a deactivated user gets at login | users page (7)                | `PUT /users/{id}` `is_active: false` → delete the user's Sanctum tokens; self → 422 `errors.is_active` / `errors.role`; `POST /auth/login` for an inactive user → its `error_code` and message                          |
| BF-40 | P3  | Arabic labels: `payment_status_label` for `partial` "دفعة جزئية" → "مدفوعة جزئياً"; `role_label` "أدمن (ريسبشن)" → "أدمن", "وركر (بائع)" → "عامل" (no English transliteration)                                                                                             | invoices, debts, users        | Same wording as the mobile app. Until then the dashboard shows its own labels for these known values                                                                                                                    |
| BF-41 | P2  | Sales per main category for a period: `GET /reports/categories?from=&to=` → `Array<ReportRow & { category_key, category_name }>` (subcategory sales counted under their main key)                                                                                         | reports "الفئات"              | Same `ReportRow` as sellers / customers, so the reports table and its server totals work unchanged                                                                                                                      |

Retired with v12: BF-02 (purchases), BF-03 (category key), BF-23 (global search), BF-25 (→ handoff "Also open"), BF-26 (→ [7]), BF-27 (→ [5]), BF-28 and BF-29 (→ v12 prices and [10]), BF-30 (→ cancel, [6]), BF-31 (→ line edits), BF-32 (→ payment status, [3], [11]).
