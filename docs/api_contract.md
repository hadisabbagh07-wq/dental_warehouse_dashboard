# API contract — Super Admin dashboard

Source of truth: the Postman collection **"Medical Warehouse API"**, export **v14** (`MedicalWarehouse-Full-API-v14.postman_collection.json`, 159 requests, shared by Saleh on 2026-12-24, backend live). It replaces v12 (2026-12-21) and the v13 change list (`docs/api_changes_backend.md`, kept as a record). The collection file is **not** committed (it holds sample tokens).
Every v14 success example of an endpoint the dashboard reads was parsed with the dashboard's zod schemas on 2026-12-24 (PR A). Differences that don't break the dashboard are noted under each endpoint.
This file lists only what the dashboard uses, the page or widget that uses it, and every gap.

`scripts/check-endpoints.mjs` fails CI if code calls a path that is not written here (in backticks, as `METHOD /path`).
Paths are relative to `VITE_API_BASE_URL` (Postman: `http://127.0.0.1:8000/api/v1`). Path params are written `{id}`.

Legend: **[real]** in v14 · **[fake-only]** not in v14: the fake API serves it until the backend adds it (see [Backend follow-ups](#backend-follow-ups)) · **[target]** a field the dashboard is built on that v14 does not send yet (fake-only too). **(PR x)** = in v14, wired in that PR of the v14 plan (order A, B, G, C, D, E, H, I, J, K, F); until then the dashboard keeps its current behaviour.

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

| HTTP | `error_code`                                                                                               | Dashboard behaviour                                                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 422  | `validation_failed`                                                                                        | Map `errors` to form fields (`setError`); unknown keys (e.g. `category`) → form-level alert                                                                   |
| 401  | `invalid_credentials`                                                                                      | Login form only: "wrong email/password" (server message)                                                                                                      |
| 401  | `unauthenticated`                                                                                          | Clear session → `/login` ("انتهت الجلسة")                                                                                                                     |
| 403  | `account_disabled` (v14)                                                                                   | Login form: title "الحساب موقوف" + server message. Any other request (an old token of a deactivated account): clear session → `/login`, "الحساب موقوف" notice |
| 403  | `forbidden`                                                                                                | Inline "no permission" state (server message)                                                                                                                 |
| 403  | `invoice_edit_forbidden`                                                                                   | Not expected (super admin may edit final invoices); form-level alert if it appears                                                                            |
| 404  | `not_found`, `product_not_found`                                                                           | Not-found state with a back link                                                                                                                              |
| 404  | `draft_not_found`                                                                                          | Not used by the dashboard (sale cart only)                                                                                                                    |
| 405  | `method_not_allowed`                                                                                       | Not expected; form-level alert with the server message                                                                                                        |
| 422  | `insufficient_stock`                                                                                       | Form-level alert (purchase cancel, line edits)                                                                                                                |
| 422  | `invoice_has_payments` (v14)                                                                               | Cancel dialog: server message + "إلغاء الدفعات" (void the payments with the same reason, then cancel again)                                                   |
| 422  | `invoice_cancelled`, `invoice_replaced` (v14)                                                              | Server message in the action's dialog (the dashboard offers no action on those invoices)                                                                      |
| 422  | `below_min_price`, `price_missing`, `price_tier_draft_only`, `invoice_empty` (v14)                         | Server message where the action happens (`errors` key → that line or field when it matches, otherwise form-level alert). Mostly sale-flow codes               |
| 422  | `already_paid`, `amount_exceeds_due`, `payment_already_voided` (v14)                                       | Server message in the payment dialog (`errors.amount` under the amount field)                                                                                 |
| 422  | `category_not_empty`, `customer_has_debt`, `cannot_change_own_account`, `purchase_already_cancelled` (v14) | Server message in the confirm dialog; only "تراجع" stays                                                                                                      |
| 422  | `too_many_images` (v14)                                                                                    | Photos (PR D): server message under the photos                                                                                                                |
| 422  | `import_file_invalid`, `import_has_errors` (v14)                                                           | Stock import (PR G): file error / per-row errors (`errors["rows.{n}.{column}"]`), nothing saved                                                               |
| 422  | `below_cost`, `customer_required`, `return_window_closed`, `return_quantity_exceeded`                      | Form-level alert if they appear                                                                                                                               |
| 429  | `too_many_requests`                                                                                        | Show message; login is throttled to 5/min                                                                                                                     |
| 503  | `service_busy`                                                                                             | Error state with retry                                                                                                                                        |
| 500  | `server_error`                                                                                             | Error state with retry                                                                                                                                        |

A missing `error_code`, a non-JSON body, or a body that fails the zod schema → `ApiError{ kind: 'invalid_response' }` (never a crash). A schema failure also logs, with `console.warn`, the request and the path of each field that broke (`API: unexpected response for GET /products: items.3.manufacturer (invalid_type)`), never a value. An unknown `error_code` is an `http` error that shows the server's message.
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

### Enums (v14)

| Field                              | Values                                                                                                                                                                                                                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user.role`                        | `super_admin`, `admin`, `worker`                                                                                                                                                                                                                                                  |
| `category.key` (main only)         | `human`, `labs`, `dental`, `pharmacists`, `braces`, `medical_devices`; `null` on subcategories and on main categories created later (v14)                                                                                                                                         |
| `category.type`                    | `category` (main), `subcategory`                                                                                                                                                                                                                                                  |
| `price_tier`                       | `first`, `second`. Per line = the seller's choice (v14 `items[].price_tier`); on the customer and the invoice v14 still sends it, the dashboard ignores it                                                                                                                        |
| `price_currency` (product)         | `usd`, `syp`: the currency the prices were typed in (v14)                                                                                                                                                                                                                         |
| `missing_prices[]` (product)       | `first`, `second`: that price is not known; its amount is `0` and is shown "غير محدد", never "0 ل.س" (PR B). Unknown entries are ignored                                                                                                                                          |
| `history[].action` (invoice)       | `cancel`, `edit`, `payment_void` (more may come: shown with `action_label`)                                                                                                                                                                                                       |
| `invoice.status`                   | `draft`, `final`, `replaced`, `cancelled`                                                                                                                                                                                                                                         |
| `payment.status`, `payment_status` | `paid`, `unpaid`, `partial` (a debt paid in part, the normal state between installments). Never offered as a choice on a sale or in "تغيير حالة الدفع" ([3]). v14 labels: "مدفوعة" / "دين" / "مدفوعة جزئياً" (BF-40 done for this label). Shown next to the server's own `summary` |
| `payment.method`                   | `cash`, `card`, `bank_transfer`                                                                                                                                                                                                                                                   |
| `purchase.status`                  | `final` ("مُدخلة للمستودع"), `cancelled`                                                                                                                                                                                                                                           |
| `stock_movement.type`              | `purchase`, `sale` (others: BF-10)                                                                                                                                                                                                                                                |
| `stock_movement.source`            | `manual`, `purchase`, `invoice`                                                                                                                                                                                                                                                   |
| `return.settlement`                | `store_credit`, `refund`, debt reduction                                                                                                                                                                                                                                          |
| `reissue.reason`                   | `return`, `settlement`                                                                                                                                                                                                                                                            |

Zod schemas accept the listed values and map anything else to `unknown` with the server's `*_label` text, so a new backend enum never crashes a page.

### Headers

- `Accept: application/json`, `Accept-Language: ar`.
- Bearer mode: `Authorization: Bearer <token>`. Cookie mode: `withCredentials` + `X-XSRF-TOKEN` (ADR-0003, BF-24).

### Roles (v12, 2026-12-17; unchanged in v14)

- **worker**: customers (list/add), products (browse), sell cash or debt.
- **admin**: + products, stock, purchase invoices, payments, payment status, returns. Sees prices with the increase only.
- **super_admin**: everything + cost prices, price before increase (`totals.real`, `items[].real_*`), editing final invoices, cancelling purchase invoices, users, reports. The dashboard is for this role only.

---

## 1. Auth

### `POST /auth/login` [real] — Login page

Body `{ email, password }`. 200 → `data: { token, token_type: "Bearer", user: User }`.
401 `invalid_credentials`, 403 `account_disabled` (right password, deactivated account: "هذا الحساب موقوف، راجع المدير."), 422 `validation_failed`, 429 `too_many_requests`.
After success: if `user.role !== "super_admin"` → `POST /auth/logout` with that token, discard it, show **"هذه اللوحة مخصصة للمدير العام فقط"**.

`User = { id, name, email, phone, role, role_label, is_active }`

### `GET /auth/me` [real] — App start (session restore), sidebar user card

200 → `User`. 401 `unauthenticated` → login. 403 `account_disabled` (the account was deactivated: v14 answers this to every old token) → session cleared, login with the "الحساب موقوف" notice. Same role check as login.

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

Six main categories have a fixed `key`: `human` بشري · `labs` مخابر · `dental` أسنان · `pharmacists` صيادلة · `braces` مشدات · `medical_devices` أجهزة طبية. **v14: the super admin may add main categories** (Saleh, 2026-12-23); they have `key: null` and their own price names. Every category carries `first_price_label` / `second_price_label`: set on main categories, inherited by subcategories. The server's names win everywhere; `core/pricing` is the fallback only when they are missing (PR H). Subcategories (`key: null`, two levels only) are full CRUD. The main key of a subcategory is `parent.key`.

`Category = { id, key|null, name, type, parent_id|null, parent?: { id, key, name }|null, description|null, first_price_label, second_price_label, sort_order, is_active, products_count, subcategories?, created_at }`

`GET /categories` without `tree=1` is a flat list without `subcategories` (the dashboard always asks for the tree).

### `GET /categories?tree=1` [real] — Categories page (tree), product form category picker, product filters

### `GET /categories?parent_id={id}` [real] — Subcategories of one main category (`parent_id=0` = main only)

### `GET /categories/{id}` [real] — not used (the tree carries every field the edit dialogs need)

### `POST /categories` [real] — "إضافة فئة فرعية", "إضافة فئة رئيسية" (PR H)

Subcategory: body `{ name, parent_id, description?, sort_order? }`. Main category (super admin only, PR H): no `parent_id`, and both `first_price_label` and `second_price_label` are required (422 "اكتب اسم السعر الثاني كمان." when one is missing; 403 `forbidden` "إضافة فئة رئيسية أو تغيير أسماء أسعارها للسوبر أدمن بس." for anyone else). 201 → `Category`. The dashboard sends `{ name, description?, sort_order?, first_price_label, second_price_label }`.

### `PUT /categories/{id}` [real] — "حفظ الفئة"

Body `{ name, parent_id?, description|null, sort_order, is_active }` (+ `first_price_label`, `second_price_label` on a main category, PR H). A main category never sends `parent_id`; a subcategory always does (it can move to another main category, and its products follow).

### `DELETE /categories/{id}` [real] — "حذف الفئة"

422 `category_not_empty` (v14) with `errors.category` when it has products → the server's message in the confirm dialog. A main category may be deleted only with no subcategories and no products (PR H): the dashboard disables its delete icon otherwise ("احذف فئاتها الفرعية وانقل منتجاتها أولاً"), and still shows the server's refusal if it comes.

---

## 4. Products & stock

### Price names (one table, `core/pricing`)

Two selling prices per product, `prices.first` and `prices.second`. v14 sends their names on every category (`first_price_label`, `second_price_label`). Since PR H the dashboard names a product's prices with its **main category's labels from the tree** (`GET /categories?tree=1`, matched by `category.parent.id ?? category.id`): products list, product page, product form and purchase lines. Only when a label is missing or blank (or while the tree loads or fails), and on invoice lines (no labels or main id there — BF-42), they are named by the **main category key**:

| `key`                                      | `first` | `second` |
| ------------------------------------------ | ------- | -------- |
| `human`                                    | طبيب    | عموم     |
| `dental`                                   | طبيب    | طالب     |
| `labs`                                     | طبيب    | عموم     |
| `pharmacists`, `braces`, `medical_devices` | صيدلي   | عموم     |
| missing or unknown                         | سعر 1   | سعر 2    |

Never show "السعر الأول/الثاني" (v12's `tier_label`). `prices.cost` is always **"سعر التكلفة"** (super admin only), never "جملة". Labs was جملة / مفرق until 22 Dec 2026 (same as the mobile app now). The seller picks first or second on each line; no price is derived from the customer.

### `GET /products` [real] — Products page table, low-stock widget, purchase product picker

Query `page, per_page, search` (name / product_code / barcode / manufacturer, Arabic-normalized), `category_id` (main includes subs) or `category_key`, `manufacturer`, `low_stock` (0/1), `is_active` (v14), `price_tier` (adds `price`). Paged `Product[]`.
The dashboard filters a main category by its `category_id`, never `category_key` (Saleh, 2026-12-24): the v14 example of `?category_key=dental` answers the light search shape, not `Product`. Missing: `sort`/`direction` — BF-11; the "بحاجة لإكمال" filter and its counts — BF-44 (PR F, fake-only): the dashboard sends `needs_completion=1` and, for one reason, `reason=<reason>`, and reads `needs_completion_counts: { all, missing_prices, cost_missing, no_images, no_description, out_of_stock, general_subcategory }` (counts over the other filters) beside `items` in every list answer. The status filter stays fake-only until the dashboard switches to v14's `is_active` (BF-11). v14 list items carry `prices.cost` for the super admin (BF-12 done).

```ts
Product = {
  id, name, product_code, manufacturer|null /* null on imported products (Al-Ameen) */,
  barcode|null, description|null, image_url|null /* the primary photo */,
  images: [{ id, url, sort_order, is_primary }],          // v14, up to 6
  category_key|null,                                       // v14, the main key (null for a new main)
  category: { id, key|null, name, parent: { id, key, name }|null },
  price_currency: 'usd'|'syp',                             // v14, the currency the prices were typed in
  prices: { first: MoneyPair, second: MoneyPair, cost?: MoneyPair /* super admin only */ },
  missing_prices: ('first'|'second')[],                    // v14: amount 0 = not known → "غير محدد"
  cost_missing?: boolean,                                  // v14, super admin only: cost 0 = not known
  first_max_discount_percent|null, second_max_discount_percent|null,  // v14, 0–100, null = no limit
  min_prices: { first: MoneyPair|null, second: MoneyPair|null },      // v14, from the max discount
  price?: { tier, tier_label, usd, syp },   // only with price_tier=; the dashboard ignores tier_label
  stock_quantity, min_stock_alert, is_low_stock, is_active, created_at
}
```

### `GET /products/{id}` [real] — Product edit page

Super admin gets `prices.cost`. 404 `product_not_found`.

### `GET /products/barcode/{code}` [real] — Purchase form / stock adjust: scan a barcode or type a product_code

### `GET /products/search` [real] — Header search (products), purchase-form product picker

Query `q` (required: 422 without it), `category_key?`, `price_tier?`, `limit?`. Light results without count; exact barcode / code first. v14 sends `category_key` on each result ([8] done); new main categories have `key: null`, so their price names need BF-42.

### `POST /products` [real] — "حفظ المنتج" (new)

`multipart/form-data`: `name, product_code?` (auto `P-00027`), `manufacturer, category_id, barcode?, price_currency (usd|syp), cost_price, first_price, second_price, initial_stock?, min_stock_alert?, image?` (v14 also takes `images[]`, up to 6: PR D; a price may be left out and is then listed in `missing_prices`). Prices are sent as the exact decimal strings typed; with `syp` the **server** converts. 201 → `Product`. 422 field errors (`product_code` duplicate, `*_price` required).

### `PUT /products/{id}` [real] — "حفظ المنتج" (edit)

JSON: `name, product_code, manufacturer, category_id, cost_price, first_price, second_price, min_stock_alert, is_active` (+ `price_currency`). Replaced by `PATCH` in PR C.

### `PATCH /products/{id}` [real] (PR C) — Product edit, activate / deactivate

Only the fields sent change: any of the `PUT` fields plus `description`, `first_max_discount_percent`, `second_max_discount_percent` (0–100, `null` = no limit; 422 over 100). Switching `price_currency` with prices re-types them in that currency; with the currency only, the prices are converted by the server. 200 → `Product` with the new `min_prices`. `{ is_active }` alone activates / deactivates (BF-34 done).
Dashboard (PR C): "تعديل المنتج" sends only the fields that differ from the product as returned. The form opens in the product's own `price_currency` (cost too); switching shows the server's amounts in the other currency, and saving them unchanged sends `{ price_currency }` alone. A price the server doesn't know may stay empty and is not sent. Empty description / percent → `null`. A new image goes as multipart `POST` + `_method=PATCH` (fake-only until PR D). "أدنى سعر بيع" on the product page shows `min_prices` with its percent, or "بلا حد للخصم".

### `POST /products/{id}` [real] (PR D) — Add photos

`multipart/form-data` with `_method=PATCH` and `images[]`. New photos go after the current ones; 6 in all, else 422 `too_many_images`. 200 → `Product`.

### `PATCH /products/{id}/images` [real] (PR D) — Reorder photos, set the main photo

Body `{ order?: id[] /* every image id, in the new order */, primary_id?: id }`, one or both. 200 → `Product`.

### `DELETE /products/{id}/images/{image}` [real] (PR D) — Remove a photo. 200 → `Product`; 404 `not_found` ("الصورة غير موجودة.").

Dashboard (PR D): photos are managed on the product page ("صور المنتج": add, move one place, "اجعلها الرئيسية", delete with a confirmation that names the photo and says when the main photo moves to the next one). Each answer is the whole product and replaces the page data. "منتج جديد" sends `images[]` (up to 6; the old `image` field is no longer sent); "تعديل المنتج" links to the product page for photos. The browser checks jpg / png / webp, 4 MB each and 6 in all before sending; the server checks again (422 `too_many_images`, its message shown). Moving a photo sends the full `order`.

### `PATCH /products/bulk` [real] (PR E) — "نقل إلى فئة"

Body `{ product_ids: id[] /* up to 2000 */, category_id /* main or subcategory */ }`. All move or none.

Dashboard (PR E): a checkbox on each row and one for the page; the selection survives paging and filters until it is moved or cleared. "نقل إلى فئة" opens a dialog (main category, optional subcategory) and sends all selected ids at once; more than 2000 selected disables the button with a message. The toast shows the server message and its `updated_count` / `category.name`. A refusal is shown in the dialog and nothing is moved; never retried.

### `POST /products/import?type=stock` [real] (PR G) — Stock import page

`multipart/form-data` `file` (.xlsx, max 5 MB) with columns `product_code, quantity, cost`, optional `cost_currency`. `quantity` is the **counted** quantity (it replaces the stock), not an increase. Without `dry_run=0` the server only checks the file and answers the preview (changes and errors); with `dry_run=0` it saves. 422 `import_file_invalid` (`errors.file`, e.g. missing columns), 422 `import_has_errors` (`errors["rows.{n}.{column}"]`, nothing saved).
Answer (both modes): `{ dry_run, summary: { rows, quantity_changed, cost_changed, unchanged, errors_count }, changes: [{ row, product_id, product_code, name, quantity_before, quantity_after, cost_before|null, cost_after|null }], errors: [{ row, product_code|null, message }] }`. The page shows the counts and amounts exactly as sent; the currency of `cost_before`/`cost_after` is not stated, shown as USD until BF-45. Save is offered only after a preview with changes and no errors, behind a confirmation; never retried. Saved movements have `type: "import"` ("جرد من ملف").

### `DELETE /products/{id}` [real] — "حذف المنتج" (confirmation names the product). 200 `data: null`.

### `POST /products/{id}/stock` [real] — Stock adjustment dialog

Body `{ quantity, type: "purchase", note? }`. 201 → `StockMovement`. The dashboard's "إضافة كمية" always sends `type: "purchase"` and makes the reason **required**, sent as `note` (Saleh, 2026-12-22). Other types, negative quantities (decrease) and a separate `reason` field: BF-10. Goods bought from a supplier go through purchases (§5).

### `GET /stock-movements` [real] — Stock page (movements), product history

Query `product_id?, page, per_page` (v14 also `user_id, type, date_from, date_to, category_key, category_id`). Used on `/stock/{productId}`. Paged `StockMovement[]`.
`StockMovement = { id, product: { id, name, stock_quantity }, user: { id, name }, quantity /* signed: sales are negative */, type, source, invoice_id|null, purchase_invoice_id|null, note|null, created_at }`

---

## 5. Purchases (stock in)

Admin and super admin; worker has no access. Cancelling is super admin only. The super admin sees every cost (`unit_cost`, `line_total`, `total`); v14 leaves them out for admin ([2] done, no effect on the dashboard). A cancel of a cancelled purchase → 422 `purchase_already_cancelled`.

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

v14 refuses a customer with unpaid debts: 422 `customer_has_debt` ("لا يمكن حذف زبون عليه ديون غير مسدّدة."), shown as is, only "تراجع" stays (BF-38 done). The fake API also refuses a customer with any invoice.

### `GET /customers/{id}/account` [real] — Customer page: balance card + open invoices

`data: { customer, invoiced, paid, outstanding_debt, overdue_debt, credit, net_balance: MoneyPair, open_invoices_count, open_invoices: [{ id, invoice_number, finalized_at, due_date, is_overdue, payment_status, total, paid, due }] }`

### `GET /customers/{id}/payments` [real] — Customer page: payments tab. Paged `Payment[]`.

### `POST /customers/{id}/payments` [real] — "تسجيل الدفعة" on the customer page

Body `{ amount, currency: usd|syp, method: cash|card|bank_transfer, note? }`. The server allocates to open invoices (`allocations`).

---

## 7. Invoices

### `GET /invoices` [real] — Invoices page

Query `page, per_page, status, customer_name` (name + shop name), `search` (also invoice number), `seller_id` (v14 also `payment_status, customer_id, invoice_number, overdue, date_from, date_to, category_key, category_id`). Paged `InvoiceSummary[]` (= `Invoice` without `items`, `payments`, `history`). Missing: sort — BF-04 (the date and payment filters are in v14 and wired: `date_from`, `date_to` (YYYY-MM-DD, invoice date, inclusive), `payment_status`). The dashboard offers number (`search`), customer, seller (options from `GET /users`) and status (`final|replaced|cancelled`); date range (`date_from`, `date_to`) and payment status (`paid|unpaid|partial`, each its own option; v14 `unpaid` = nothing paid yet, `partial` = a debt paid in part; filtering by partial is allowed, D9 only forbids setting it). One "كل الديون" option (unpaid + partial) waits for BF-46. The URL keeps `from`, `to`, `payment`. A cancelled invoice shows no payment pill; `partial` shows the server's `payment.summary`.

### `GET /invoices/{id}` [real] — Invoice details page

```ts
Invoice = {
  id, invoice_number, status, status_label, price_tier, price_tier_label, exchange_rate,
  customer: { id, name, shop_name, price_tier, price_tier_label, phone } | null,
  seller: { id, name },
  totals: { real?: MoneyPair /* super admin */, adjusted: MoneyPair },
  payment_status, payment_status_label,      // v14, same as payment.status
  payment: { status, status_label, paid: MoneyPair, due: MoneyPair, summary, due_date|null, is_overdue },
  returns: { window_days, deadline|null, is_window_open, returned: MoneyPair },
  reissue: { reason, reason_label, replaces: {…}|null, replaced_by: {…}|null },
  notes, items: InvoiceItem[], payments: InvoicePayment[],
  history: InvoiceHistory[],                  // v14, detail only
  expires_at|null,                            // v14: when an open draft expires; null once final
  finalized_at|null, created_at
}
InvoiceItem = { id, product_id, product_name, quantity, returned_quantity, returnable_quantity,
  real_unit_price?, real_line_total?,          // super admin only
  adjusted_unit_price, adjusted_line_total: MoneyPair,
  price_tier|null, category_key|null }         // v14 ([10] and [8] done)
InvoicePayment = { payment_id, amount: MoneyPair, currency, original_amount, method, paid_at, is_voided }
InvoiceHistory = { action, action_label, reason|null, user: { id, name }|null /* null = the system */, payment_id|null, at }
```

A line shows its price name (from `category_key` + `price_tier`) when both are present. The invoice-level `price_tier` is ignored. "سجل العمليات" (history) is shown on the details page in the server's order (newest first), each entry with `action_label`, its reason ("بدون سبب" when null), who ("بواسطة النظام" when `user` is null) and when (Damascus). A cancelled invoice shows the newest `cancel` entry's reason, who and when at the top (PR K). Line cost / profit is not exposed — BF-15.

### `GET /invoices/number/{invoice_number}` [real] — Header search: exact invoice number

### `GET /invoices/{id}/returns` [real] — Invoice page: returns tab

### `GET /returns` [real] — Invoices page: "المرتجعات" tab

`Return = { id, return_number, invoice: { id, invoice_number }, customer, processed_by, total: MoneyPair, settlement: { debt_reduced, store_credit: MoneyPair, refund: { usd, currency, amount, method } }, deferred, reissued_invoice_id, reason, window_overridden, returned_at, items: [{ invoice_item_id, product_id, product_name, quantity, restocked, unit_price, line_total }] }`

### Invoice actions (super admin)

Every action below is never retried automatically, disables its button while pending, and refreshes the invoice, the customer's account and the debts views afterwards. **Cancel and every final-invoice edit require a `reason` in the UI** (Saleh, 2026-12-21: super-admin actions must be explainable later). The dashboard sends `reason` in the body; v14 stores it in `history[]` (BF-33 done). Payment status `unpaid` keeps its own optional `reason`.

### `PATCH /invoices/{id}/payment-status` [real] — "تغيير حالة الدفع"

Final invoices, admin and super admin. Body either
`{ payment_status: "paid", currency: usd|syp, method: cash|card|bank_transfer, note? }` (records one payment for everything still due) or
`{ payment_status: "unpaid", reason? }` (voids the payments recorded on this invoice only: a full debt again).
200 → `Invoice`. 422 `already_paid` when nothing is due. 422 when a payment is shared with other invoices or left credit (only the super admin can void it from the payments list; a distinct `error_code` is handoff "Also open"). `unpaid` on a walk-in invoice (no customer) → **[11] A debt needs a customer** (the dashboard never offers it). There is **no partial** status anywhere in the dashboard: **[3] No partial payment**. The dialog offers paid / unpaid as radios: paid is off when nothing is due; unpaid is off on a walk-in invoice ("لا يمكن تحويل فاتورة بلا زبون إلى دين.") and when there is no active payment. The confirmation shows the server's `due` (paid) or `paid` (unpaid).

### `POST /invoices/{id}/cancel` [real] — "إلغاء الفاتورة"

200 → `Invoice` with `status: cancelled` and a `cancel` entry in `history[]`; stock is released. Body `{ reason }` (required for a final invoice; v14 answers 422 without it). Refused while the invoice has payments: 422 `invoice_has_payments` ("على الفاتورة دفعات مسجّلة. أبطِل الدفعات أولاً (سوبر أدمن) ثم ألغِ الفاتورة.", `errors.invoice`; the super admin first voids them with `POST /payments/{id}/void`); 422 `invoice_cancelled` / `invoice_replaced` on those invoices; never allowed with returns (backend rule, confirmed by Saleh 2026-12-21). When the server refuses, the dashboard shows the server's `message`. Cancelling a final invoice must be super admin only: **[6] Admin can't cancel a final invoice**. The confirmation names the invoice and its effect. The dialog lists the stock each line gives back and the server's total. After a refusal the confirm button stays off; if the invoice still has payments it offers "إلغاء الدفعات": every active payment is voided one by one with the same reason (`POST /payments/{id}/void`, never retried, stops at the first refusal), then the super admin may try the cancel again (BF-36 done in v14).

### Editing a final invoice (replaces the old revise flow)

After finalize only the super admin edits an invoice (items, prices, customer, notes); others get `403 invoice_edit_forbidden`. Each call returns the whole `Invoice`, totals recomputed by the server. There is no preview step. Dashboard: quantity (per line), remove line ([fake-only], `capabilities.removeInvoiceLine`), "تعديل الأسعار" (all lines, one currency, only changed prices sent exactly as typed) and "تعديل الزبون والملاحظات" are offered on `final` invoices only. Each confirmation names the invoice and states the stock change (a count) and, for a removed line, the server's line total; the new totals always come back from the server.

### `POST /invoices/{id}/items` [real] — "إضافة منتج" on a final invoice. Body `{ product_id | barcode, quantity, reason }`.

### `PATCH /invoices/{id}/items/{item}` [real] — Change a line's quantity. Body `{ quantity, reason }` (per-line `price_tier`: [10]).

### `DELETE /invoices/{id}/items/{item}` [real] — Remove a line

In v14 (super admin, final invoices; answers the whole `Invoice`). The dashboard still shows it on the fake API only (`capabilities.removeInvoiceLine`) until a small follow-up PR turns it on.

### `PUT /invoices/{id}/prices` [real] — Change unit prices

Body `{ currency: usd|syp, items: [{ id, adjusted_unit_price }], reason }` (exact decimal strings typed). The server may answer `below_cost` for other roles; the super admin may sell below cost.

### `PATCH /invoices/{id}` [real] — Change customer or notes. Body `{ customer_id?, notes?, reason }`.

`price_tier` on a final invoice → 422 `price_tier_draft_only` (the tier changes on drafts only; on a final invoice the price itself is edited). The dashboard never sends it.

---

## 8. Payments & debts

### `GET /payments` [real] — Debts page: payments tab

Query `page, per_page, voided` (0/1). Paged `Payment[]`.
`Payment = { id, customer: { id, name }, received_by?: { id, name }, currency, amount, value: MoneyPair, exchange_rate, method, note, paid_at, is_voided, voided_at, void_reason, allocations: [{ invoice_id, invoice_number, amount_usd }] }` (v14 pay answers leave `received_by` out).

### `GET /payments/summary` [real] (PR I) — Reports: payments in a period

Query `from, to`.

### `POST /invoices/{id}/payments` [real] — Debts page → فواتير الدين → "تسجيل دفعة"

Body `{ amount, currency: usd|syp, method: cash|card|bank_transfer, note? }`. 201 → `Payment`. A debt is paid later in one or more payments (installments) or in one full payment, same as the admin mobile app ("no partial payment" is about the sale only, D9 / [3]). The amount field starts at the server's own `remaining.usd` / `remaining.syp` text ("كامل المتبقي" refills it) and is sent exactly as typed; the UI only checks it is > 0. More than the remaining → 422 `amount_exceeds_due` (v14; v12 said `validation_failed`) with `errors.amount` ("المبلغ أكبر من المتبقي على الفاتورة (23.27 $ = 3,090 ل.س)."), shown under the field. After a part payment the invoice shows the server's new remaining and `partial` ("مدفوعة جزئياً") until it reaches 0. Never retried.

### `POST /payments/{id}/void` [real] — "إلغاء الدفعة" (super admin only). Body `{ reason }`. The dialog names the payment, its customer and the invoices it returns to as debt. Already voided → 422 `payment_already_voided`. v14 adds a `payment_void` entry to each invoice's `history[]`.

### `GET /debts` [real] — Sidebar badge (overdue count), Debts page header, overview debts card

Query `sort=amount, page, per_page`.
`data: { summary: { debtors_count, open_invoices, overdue_invoices, total_debt, overdue_debt: MoneyPair }, debtors: Paged<{ customer_id, customer_name, customer_phone, open_invoices, debt: MoneyPair, overdue_usd, oldest_invoice_at }> }`
Sidebar badge = `summary.overdue_invoices`.

### `GET /reports/debts` [real] — Debts page: invoices with debt

Query `status, customer_name, customer_id, seller_id, overdue=1, sort=remaining|oldest|newest, page, per_page`. v12 still offers `status=partial` and `partial_count`: the dashboard filters on `unpaid` only ([3]).
`data: { summary: { invoices_count, debtors_count, unpaid_count, partial_count, total, paid, remaining: MoneyPair, summary }, invoices: Paged<{ invoice_id, invoice_number, customer, seller, payment_status, payment_status_label, total, paid, remaining, summary, due_date, is_overdue, finalized_at }> }`

### `GET /reports/debtors` [real] — Overview "أكبر المدينين", Debts page: by customer

Paged `{ customer: { id, name, shop_name, phone }, open_invoices, unpaid_invoices, partial_invoices, total, paid, remaining: MoneyPair, summary, oldest_invoice_at }`.
Sorted by remaining, largest first (v12 sample). No customer type column.

---

## 9. Reports (super admin)

Checked 2026-12-24: every v14 example response of the report endpoints the dashboard reads today parses with its zod schemas, except `sales-series` with `group=month` (`period` = `YYYY-MM`) and the paged `stagnant-products`. Both are read in PR I. Checked again 2026-12-25 with a real `/reports/customers` answer: the walk-in row has `customer_id: null` (fixed in PR I) and `margin_percent` can be a whole number. v14 adds `units_without_cost` to report rows: when it is above 0 the dashboard says "N قطع بدون سعر تكلفة" under the margin (report tables) and on the overview profit card (report wiring PR).

All take `from`, `to` (`YYYY-MM-DD`, inclusive) unless noted. `ReportRow`:
`{ invoices_count, units_sold, revenue, list_revenue, cost: MoneyPair, profit: { from_list_prices, from_price_adjustments, total: MoneyPair }, margin_percent }`

### `GET /reports/dashboard` [real] — Overview KPI row

`data: { exchange_rate: { usd_to_syp, set_at, set_by /* name */, change? /* BF-09, fake-only */ }, today: ReportRow, period: ReportRow & { from, to }, returns: { returns_count, value, refunded, store_credit, debt_reduced }, inventory: Inventory, top_products: { by_profit, by_quantity }, low_stock: [] }`
`low_stock` was empty in the sample — BF-17 (the widget uses `GET /products?low_stock=1`).

### `GET /reports/sales-series` [real] — Overview sales + profit chart, Reports page

Query `from, to, group` (`day|week|month`, v14: week starts Saturday, `period` = its first day; month `period` = `YYYY-MM`, read as its first day; BF-07 done, wired in PR I: week is the default grouping). `data: Array<ReportRow & { period }>`; days without sales are omitted.

### `GET /reports/top-products` [real] — Overview "الأكثر مبيعاً" (`sort=quantity`) / "الأكثر ربحاً" (`sort=profit`)

Query `from, to, sort, limit`. `data: Array<ReportRow & { product_id, product_name }>`. Category key and unit: BF-16, BF-18.

### `GET /reports/stagnant-products` [real] (PR I) — Overview "منتجات راكدة"

v14: query `days, page, per_page, category_key, category_id`; paged (`{ items, pagination }`), in stock, active, not sold for N days (or never sold and added before that), `stock_value` at cost. The dashboard sends `days, per_page` and reads `items[]`: `{ product_id, name, product_code, category_key|null, stock_quantity, stock_value: MoneyPair, cost_missing, last_sold_at|null, days_without_sale }` (BF-21 done, PR I).

### `GET /reports/sellers` [real] — Overview "أداء العمال هذا الشهر"

`data: Array<ReportRow & { seller_id, seller_name, sales_share_percent }>` (v14: `sales_share_percent`, BF-05 done; price edits per seller come from `GET /reports/price-edits`, BF-06 done; both wired in the report wiring PR, overview workers card).

### `GET /reports/customers` [real] — Reports page: top customers. Query `from, to, limit`. `data: Array<ReportRow & { customer_id /* null = walk-in */, customer_name }>`.

### `GET /reports/categories` [real] (PR I) — Reports page "الفئات"

Query `from, to`. `data: Array<ReportRow & { category_id, category_key, category_name }>`. Sales by main category (BF-41 done), shown on the real API since PR I.

### `GET /reports/margin` [real] (PR I) — Margin, total and by main category

Query `from, to`. Only sales with a known cost; what was left out is in `excluded_without_cost` (`products_count`, `units_sold`, `revenue`), shown as "مبيعات بدون تكلفة معروفة".

### `GET /reports/price-edits` [real] — Overview workers card, "تعديلات السعر"

Lines sold at a price other than the list price, per seller. Query `from, to`. Lists only sellers with at least one edited line; the card joins it to `/reports/sellers` by `seller_id` (a seller not listed = 0).
`data: Array<{ seller_id, seller_name, invoices_count, edited_lines, increased_lines, decreased_lines, increase, decrease, net: MoneyPair }>`. The card shows `edited_lines`.

### `GET /reports/adjustments` [real] (PR I) — Price adjustments by invoice. Query `from, to, page, per_page`.

### `GET /reports/daily-sales` [real] (PR I) — One day's sales (`date`), one row per seller; no cost, no profit; that day's returns subtracted.

### `GET /reports/debt-aging` [real] — Overview debts card and Debts page, "عمر الديون"

Open debt by invoice age, in total and per customer. Query `page, per_page, customer_id, seller_id`.
`data: { as_of, invoices_count, total: MoneyPair, buckets: Array<{ bucket: '0_30'|'31_60'|'61_90'|'over_90', label, invoices_count, debt: MoneyPair, share_percent? /* BF-22 follow-up, not in v14 */ }>, customers: Paged<{ customer, invoices_count, total, oldest_invoice_at, '0_30', '31_60', '61_90', 'over_90': MoneyPair }> }`.
The dashboard shows one tile per bucket (server `label`, `debt.usd`, `invoices_count`); `customers` is not read. The proportion bar is drawn only once every bucket has `share_percent` (asked of the backend; v14 has none).

### `GET /reports/inventory` [real] — Stock page header, Reports page

`Inventory = { products_total, products_active, low_stock_count, out_of_stock_count, stock_value: { at_cost, at_first_price, at_second_price: MoneyPair } }` (named with `core/pricing` per key where shown).

---

## 10. Users (super admin)

### `GET /users` [real] — Users page; invoices seller filter (`per_page=100`). Query `page, per_page`. Paged `User[]` (`id, name, email, phone, role, role_label, is_active`). Filters: BF-19. 403 `forbidden` for anyone but the super admin.

### `GET /users/{id}` [real] — Not called: the edit dialog uses the list row.

### `POST /users` [real] — "إضافة مستخدم". Body `{ name, email, password, phone, role }`. The dashboard offers `admin` and `worker` only (v12: other roles → 422 "الدور غير صالح."). The first password is typed by the super admin (8+ characters on the form; the server decides).

### `PATCH /users/{id}` [v14, not used] — Deactivate / activate with body `{ is_active }`. Not used: slice J was dropped by Saleh (25 Dec); the dashboard keeps `PUT /users/{id}` below. Signs the user out on every device; their login and old tokens then answer 403 `account_disabled`. Own account → 422 `cannot_change_own_account` (`errors.user`). BF-39 done.

### `PUT /users/{id}` [real] — "حفظ التعديلات" and "إيقاف / تفعيل الحساب". Body `{ name, email, phone, role, is_active }` (no password): activate/deactivate resends the row as the server sent it with `is_active` flipped. The signed-in super admin is never offered "إيقاف الحساب" on their own row (disabled, tooltip "لا يمكنك إيقاف حسابك"), and their own role is not editable. Whether the server also refuses this is not in v12 — BF-39 (the fake API refuses with 422 `errors.is_active` / `errors.role`). Deactivating must also sign the user out everywhere (BF-39; the fake API rejects a deactivated user's token with 401). Roles are shown as "سوبر أدمن" / "أدمن" / "عامل" by the dashboard, not v12's `role_label` (BF-40).

### `PUT /users/{id}/password` [v14, not used] — Body `{ password }`; signs the user out on every device. Not used: slice J was dropped by Saleh (25 Dec).

### `POST /users/{id}/password` [fake-only] — The dashboard's current call, shown only on the fake API (`capabilities.resetUserPassword`); stays fake-only (slice J dropped).

## 10a. Units of measure (v15 §7)

Source: `docs/api_changes_backend.md` v15 §7 (backend, 27 Dec 2026). Built to v15. **Hidden on the real API** (`capabilities.units`) until Railway serves v15: on 27 Dec `GET /units` still answered 404 there. Turn the flag on when it answers 401 without a token.

### `GET /units` [v15] — Settings → الوحدات; the product form's unit picker. All roles. `data: Unit[]`, `Unit = { id, name, is_active }`. Only active units are offered for a new product unit.

### `POST /units` [v15] — "إضافة الوحدة". Super admin. Body `{ name }`.

### `PATCH /units/{id}` [v15] — "حفظ الوحدة" (rename) and "تفعيل / إيقاف". Body `{ name }` or `{ is_active }`. Super admin. **No delete in v15**: a deactivated unit stays on the products that use it.

### Product fields (v15)

- `units: ProductUnit[]`. Empty = no units, the product works as before. `ProductUnit = { id, unit_id, name, factor, is_base, barcode, prices: { cost (super admin), first, second }, min_prices: { first, second }, missing_prices, first_max_discount_percent, second_max_discount_percent, sort_order }`. One base unit (`factor: 1`), whose prices, barcode and max discount are the product's own; up to 2 more.
- A unit's `null` max discount = the product's own percent; `100` = no limit.
- `stock_breakdown: [{ name, qty }]`: the stock in units, biggest first. Shown under the stock quantity in the stock list, product stock page, products list and product page.
- Stock, `min_stock_alert`, stock adjustments, `initial_stock` and the stock import are in the **base unit**. A unit's cost comes from the server.
- `GET /products/barcode/{code}` adds `matched_unit` (not used by the dashboard).

### Invoice lines (v15)

`items[].product_unit_id`, `unit_name`, `unit_factor` and `base_quantity`, as at sale time (`null` / `null` / 1 without units). `quantity` is in the line's unit. The invoice page shows `unit_name` under the quantity. Reports count `units_sold` in the base unit and show no unit names.

### Product units in requests (v15, used by the product form)

`POST /products` and `PATCH /products/{id}` take `units`, which is the whole list (a unit left out is removed and its barcode freed; `[]` = no units; no `units` = no change). The form sends row 0 = the base unit `{ unit_id, factor: 1, is_base: true }` with no prices (its prices, barcode and max discount are the product's). Each extra unit is `{ unit_id, factor, is_base: false, first_price?, second_price?, barcode, first_max_discount_percent, second_max_discount_percent }`:

- `factor` is a whole number of 2 or more, and two units can't share it (checked in the form too).
- Prices are typed in `price_currency`. An empty price box is left out, so a unit the server knows keeps its price.
- An empty barcode is sent as `null`.
- An empty percent is sent as `null`, which means the product's own percent.

Multipart `POST` sends Laravel array fields (`units[0][unit_id]=4`). `PATCH` sends JSON, and only when the units changed, with `price_currency`. 422 errors use `units.N.field`, where N counts the base unit as 0, and the form puts them on that row. `base_unit_id` errors such as `base_unit_locked` (changing the base unit while there is stock) show the server's message.

### Not in the dashboard yet

Purchases by unit (`product_unit_id` and `unit_cost` per purchase line, or the unit's barcode) are in v15 but not in the purchase form: a follow-up if wanted.

---

## 11. Not used by the dashboard (mobile app only)

`POST /invoices/draft`, `PATCH /invoices/draft/{id}/items/{item}`, `DELETE /invoices/draft/{id}/items/{item}`, `POST /invoices/{id}/finalize`, `POST /invoices`, `POST /invoices/{id}/scan`, `POST /invoices/{id}/scan/{scan}/confirm`, `POST /invoices/{id}/items/{item}/return`, `POST /invoices/{id}/returns`, `POST /invoices/{id}/returns/scan`, `POST /invoices/{id}/reissue`, `POST /invoices/{id}/settle`, `GET /returns/{id}`, `POST /customers/{id}/apply-credit`, `PATCH /customers/{id}`, `POST /products/identify`. Drafts expire (`expires_at`): [1] done in v14 (mobile only).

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
| `GET /search`                                | dropped: header search uses `GET /products/search`, `GET /customers?search=`, `GET /invoices?search=`                                                                                                                          |
| `POST /products/{id}` (`_method=PUT`, image) | [fake-only], BF-14                                                                                                                                                                                                             |

---

## 13. Overview widget → endpoint map

| Widget (design option B)                       | Endpoint(s)                                                         | Status                  |
| ---------------------------------------------- | ------------------------------------------------------------------- | ----------------------- |
| Rate card "سعر الدولار اليوم" + "تعديل السعر"  | `GET /exchange-rates/current`, `POST /exchange-rates`               | real                    |
| مبيعات اليوم / الأسبوع / الشهر, صافي ربح الشهر | `GET /reports/dashboard` (week and month ranges)                    | real                    |
| Sales + profit chart (week by default)         | `GET /reports/sales-series?group=day\|week\|month`                  | real (v14)              |
| الأكثر مبيعاً / الأكثر ربحاً                     | `GET /reports/top-products?sort=quantity` / `sort=profit`           | real                    |
| منتجات راكدة                                   | `GET /reports/stagnant-products`                                    | real (v14)              |
| تنبيهات المخزون + "فاتورة شراء"                | `GET /products?low_stock=1&per_page=4` (count = `pagination.total`) | real                    |
| الديون total + debtor count                    | `GET /debts` → `summary`                                            | real                    |
| Debt age tiles (4 buckets)                     | `GET /reports/debt-aging` → `buckets`                               | real (bar: BF-22 share) |
| أكبر المدينين                                  | `GET /reports/debtors?per_page=4`                                   | real (BF-13)            |
| أداء العمال                                    | `GET /reports/sellers` + `GET /reports/price-edits`                 | real                    |
| سعر الدولار (30 days) + latest changes         | `GET /exchange-rates`; change `GET /reports/dashboard`              | real (BF-08, BF-09)     |
| Sidebar "الديون" badge                         | `GET /debts` → `summary.overdue_invoices`                           | real                    |

---

## Backend follow-ups

Each item is built on the fake API first (marked `[fake-only]` / `[target]`, listed in `src/fake/FOLLOW_UPS.ts`), then switched to the real endpoint once the backend ships it. **v14 (2026-12-24)** ships many of them: they are marked "done in v14" below and leave this list once the dashboard uses them (PR named in the endpoint's section).

### Shared with the mobile app (`docs/backend_handoff.md`, names and numbers as there)

| #         | Name (handoff)                                                                | Dashboard impact                                                                                        |
| --------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [10]      | Customer type and per-line price (HIGH)                                       | **Done in v14:** `items[].price_tier` on every line. Narrowed 22 Dec 2026: no customer type             |
| [1]       | Drafts: seller cancels, drafts expire (HIGH)                                  | Done in v14 (`expires_at`); none for the dashboard (mobile sale flow)                                   |
| [4]       | Paid SYP stays as paid                                                        | Invoice and debts pages show server values; SYP decimals appear until fixed                             |
| [5]       | SYP product prices rounded to 10                                              | Products show server values (`665` until fixed)                                                         |
| [2]       | Purchase costs hidden from admin                                              | Done in v14; none (super admin sees costs)                                                              |
| [3]       | No partial payment at sale                                                    | Sale is full or debt; a debt may be paid in installments; `partial` shown with the server label         |
| [11]      | A debt needs a customer                                                       | Done in v14 (`customer_required`); "دين" not offered on walk-in invoices                                |
| [6]       | Admin can't cancel a final invoice                                            | None (super admin only)                                                                                 |
| [7]       | Fixed main categories                                                         | **Reversed** (Saleh, 2026-12-23): the super admin may add main categories with their price names (PR H) |
| [8]       | Main category key on lines and search                                         | **Done in v14** on lines and search; new main categories have `key: null` → BF-42                       |
| [9]       | USD with 2 decimals (low)                                                     | Display already rounds half-up (BF-01)                                                                  |
| Also open | `DELETE /invoices/{id}/items/{item_id}`                                       | Done in v14; turned on in PR K                                                                          |
| Also open | `PATCH /invoices/{id}` `{"customer_id": null}`                                | Take the customer off an invoice                                                                        |
| Also open | `Idempotency-Key` header on money POSTs                                       | Until then nothing but GET is retried                                                                   |
| Also open | Distinct `error_code` for the shared-payment `422` and `return_window_closed` | Until then the dashboard shows the message                                                              |

### Dashboard only

Priority: **P1** blocks a planned page, **P2** blocks part of a widget, **P3** nice to have.

| #     | P   | Need                                                                                                                                                                                                                                                                                                                                                                                                                     | Used by                                | Proposed shape                                                                                                                                                                                                                                                                                                                                      |
| ----- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BF-01 | P1  | Money as display-ready decimal strings or a documented precision per field (see [9], [4])                                                                                                                                                                                                                                                                                                                                | everything                             | `{"usd": "57.86", "syp": "7694"}`                                                                                                                                                                                                                                                                                                                   |
| BF-04 | P1  | **Filters done in v14** (`date_from`, `date_to`, `payment_status`, wired). Still missing: sorting                                                                                                                                                                                                                                                                                                                        | invoices page                          | query params                                                                                                                                                                                                                                                                                                                                        |
| BF-05 | P2  | **Done in v14:** `sales_share_percent` (wired). Seller share of sales in the period                                                                                                                                                                                                                                                                                                                                      | overview workers table                 | `share_percent` on `/reports/sellers` rows                                                                                                                                                                                                                                                                                                          |
| BF-06 | P2  | **Done in v14:** `GET /reports/price-edits` (wired, `edited_lines`). Count of price edits per seller ("تعديلات السعر"), counted by the server                                                                                                                                                                                                                                                                            | overview workers table                 | `price_edits_count` on `/reports/sellers` rows                                                                                                                                                                                                                                                                                                      |
| BF-07 | P1  | **Done in v14:** `group=week                                                                                                                                                                                                                                                                                                                                                                                             | month`(PR I).`group=week\              | month` on sales-series (week starts Saturday, Asia/Damascus)                                                                                                                                                                                                                                                                                        | overview chart toggle | same shape, `period` = first day |
| BF-08 | P3  | `from`/`to` on `GET /exchange-rates`                                                                                                                                                                                                                                                                                                                                                                                     | rate history (30 days)                 | query params                                                                                                                                                                                                                                                                                                                                        |
| BF-09 | P3  | Rate change over the period                                                                                                                                                                                                                                                                                                                                                                                              | rate history pill                      | `change` on `/reports/dashboard.exchange_rate`                                                                                                                                                                                                                                                                                                      |
| BF-10 | P1  | Stock adjustment types and sign (damaged, expired, count correction), reason                                                                                                                                                                                                                                                                                                                                             | stock page                             | `type: purchase\|adjustment\|damage…`, signed `quantity`                                                                                                                                                                                                                                                                                            |
| BF-11 | P2  | **Done in v14:** `is_active` filter; sort still missing. Products list: `sort`, `direction`, `is_active` filter                                                                                                                                                                                                                                                                                                          | products table                         | query params                                                                                                                                                                                                                                                                                                                                        |
| BF-12 | P1  | **Done in v14:** list items carry `prices.cost`. Confirm `prices.cost` is in `GET /products` list items for the super admin                                                                                                                                                                                                                                                                                              | products table cost column             | —                                                                                                                                                                                                                                                                                                                                                   |
| BF-13 | P3  | `oldest_invoice_at` as ISO 8601 with offset                                                                                                                                                                                                                                                                                                                                                                              | debtors widget                         | —                                                                                                                                                                                                                                                                                                                                                   |
| BF-14 | P2  | **Done in v14:** `images[]` endpoints (PR D). Update and remove the product image                                                                                                                                                                                                                                                                                                                                        | product form                           | `POST /products/{id}` multipart with `_method=PUT`                                                                                                                                                                                                                                                                                                  |
| BF-15 | P3  | Line cost / profit on invoice details (super admin)                                                                                                                                                                                                                                                                                                                                                                      | invoice page                           | `unit_cost`, `line_profit` on items                                                                                                                                                                                                                                                                                                                 |
| BF-16 | P2  | Main category key on top-products (the customer-type part was dropped on 22 Dec 2026)                                                                                                                                                                                                                                                                                                                                    | overview widgets                       | `category_key`                                                                                                                                                                                                                                                                                                                                      |
| BF-17 | P3  | Item shape of `reports/dashboard.low_stock`                                                                                                                                                                                                                                                                                                                                                                              | low-stock widget                       | `Product` subset                                                                                                                                                                                                                                                                                                                                    |
| BF-18 | P3  | Product unit (علبة، قطعة…)                                                                                                                                                                                                                                                                                                                                                                                               | product widgets, product form          | `unit` on `Product`                                                                                                                                                                                                                                                                                                                                 |
| BF-19 | P3  | Users list `search`, `role`, `is_active` filters                                                                                                                                                                                                                                                                                                                                                                         | users page                             | query params                                                                                                                                                                                                                                                                                                                                        |
| BF-20 | P1  | **Done in v14:** `PUT /users/{id}/password` (not used: slice J dropped). Reset a user's password by the super admin                                                                                                                                                                                                                                                                                                      | users page                             | `POST /users/{id}/password` `{ password }`, or `password` on `PUT /users/{id}`                                                                                                                                                                                                                                                                      |
| BF-21 | P2  | **Done in v14:** paged `GET /reports/stagnant-products` (PR I). Stagnant products (no sale for N days) with last sale date                                                                                                                                                                                                                                                                                               | overview "منتجات راكدة"                | `GET /reports/stagnant-products?days=60&limit=` → `{ product, stock_quantity, last_sold_at }`                                                                                                                                                                                                                                                       |
| BF-22 | P2  | **Mostly done in v14:** `GET /reports/debt-aging` (wired). Still missing: `share_percent` on each bucket (the bar). Debt aging buckets with the server's share of the total                                                                                                                                                                                                                                              | overview debts card                    | `/debts.summary.aging: [{ bucket: lt30\|30to60\|gt60, amount, customers_count, share_percent }]`                                                                                                                                                                                                                                                    |
| BF-24 | P1  | Dashboard domain: CORS for the dashboard origin, and Sanctum SPA cookie auth if chosen                                                                                                                                                                                                                                                                                                                                   | auth                                   | ADR-0003                                                                                                                                                                                                                                                                                                                                            |
| BF-33 | P2  | **Done in v14:** `history[]` with each reason (PR K). Store the `reason` of a cancel and of each final-invoice line edit (audit trail)                                                                                                                                                                                                                                                                                   | invoice actions (5c)                   | `reason` on `POST /invoices/{id}/cancel` and the item / prices / `PATCH /invoices/{id}` bodies, kept in an invoice history                                                                                                                                                                                                                          |
| BF-34 | P3  | **Done in v14:** `PATCH /products/{id}` (PR C). Change only `is_active` on a product (activate / deactivate)                                                                                                                                                                                                                                                                                                             | product page                           | `PATCH /products/{id}` `{ is_active }` → `Product`. Until then the dashboard re-sends every field with the prices in USD exactly as returned                                                                                                                                                                                                        |
| BF-35 | P2  | Example response for a refused purchase cancel (stock already sold)                                                                                                                                                                                                                                                                                                                                                      | purchase cancel (4b)                   | v12 only says `insufficient_stock` in the description. Confirm 422 `error_code=insufficient_stock`, the Arabic `message` naming the product and what is left, and the `errors` key                                                                                                                                                                  |
| BF-36 | P2  | **Done in v14:** 422 `invoice_has_payments`. Example response and a distinct `error_code` for a refused invoice cancel (payments / returns / replaced)                                                                                                                                                                                                                                                                   | invoice cancel (5)                     | v12 shows only a successful draft cancel. Proposed: 422 `invoice_has_payments` / `invoice_has_returns` with the Arabic `message`; today the dashboard decides from the invoice's own `payments`, never from the message                                                                                                                             |
| BF-37 | P2  | Customers list: `has_debt=1\|0` filter and what each customer owes                                                                                                                                                                                                                                                                                                                                                       | customers page (6)                     | `?has_debt=`; `debt: MoneyPair` on list rows                                                                                                                                                                                                                                                                                                        |
| BF-38 | P3  | **Done in v14:** 422 `customer_has_debt`. Example response (and `error_code`) for a refused customer delete (customer has invoices)                                                                                                                                                                                                                                                                                      | customer delete (6)                    | v12 shows only a successful delete                                                                                                                                                                                                                                                                                                                  |
| BF-39 | P1  | **Done in v14:** `PATCH /users/{id}`, `cannot_change_own_account`, `account_disabled` (PR A; the `PATCH` itself is not used, slice J dropped). Deactivating a user revokes all their tokens at once (a worker signed in on a phone is signed out at the next request: 401); the server refuses a super admin deactivating their own account or changing their own role; the exact error a deactivated user gets at login | users page (7)                         | `PUT /users/{id}` `is_active: false` → delete the user's Sanctum tokens; self → 422 `errors.is_active` / `errors.role`; `POST /auth/login` for an inactive user → its `error_code` and message                                                                                                                                                      |
| BF-40 | P3  | **Done in v14:** "مدفوعة جزئياً"; `role_label` still "أدمن (ريسبشن)" / "وركر (بائع)". Arabic labels: `payment_status_label` for `partial` "دفعة جزئية" → "مدفوعة جزئياً"; `role_label` "أدمن (ريسبشن)" → "أدمن", "وركر (بائع)" → "عامل" (no English transliteration)                                                                                                                                                       | invoices, debts, users                 | Same wording as the mobile app. Until then the dashboard shows its own labels for these known values                                                                                                                                                                                                                                                |
| BF-41 | P2  | **Done in v14:** `GET /reports/categories` (PR I). Sales per main category for a period: `GET /reports/categories?from=&to=` → `Array<ReportRow & { category_key, category_name }>` (subcategory sales counted under their main key)                                                                                                                                                                                     | reports "الفئات"                       | Same `ReportRow` as sellers / customers, so the reports table and its server totals work unchanged                                                                                                                                                                                                                                                  |
| BF-42 | P2  | Price names (or the main category id) on invoice lines and search results: new main categories have `key: null`, so `category_key` can't name their prices                                                                                                                                                                                                                                                               | invoice lines, search, purchase picker | `first_price_label` / `second_price_label` (or `main_category_id`) on `items[]` and search results                                                                                                                                                                                                                                                  |
| BF-43 | P2  | Report days counted in `Asia/Damascus`, not UTC (a sale at 01:00 Damascus falls on the day before)                                                                                                                                                                                                                                                                                                                       | reports, overview                      | `from`/`to` and `period` in Damascus time                                                                                                                                                                                                                                                                                                           |
| BF-44 | P2  | Products "بحاجة لإكمال": a filter and a count per reason (`missing_prices`, `cost_missing`, `no_images`, `no_description`, `out_of_stock`, `general_subcategory` = a subcategory whose name ends with "عام")                                                                                                                                                                                                             | products page (PR F)                   | `GET /products?needs_completion=1&reason=<one of the six>`; every list answer adds `needs_completion_counts: { all, missing_prices, cost_missing, no_images, no_description, out_of_stock, general_subcategory }` counted over the other filters (Saleh sends it to the backend, 2026-12-24); fake-only until then (`capabilities.needsCompletion`) |
| BF-45 | P3  | Stock import: say the currency of `cost_before`/`cost_after` (USD, or the row's `cost_currency`?)                                                                                                                                                                                                                                                                                                                        | stock import (PR G)                    | shown as USD until confirmed                                                                                                                                                                                                                                                                                                                        |
| BF-46 | P3  | `GET /invoices`: accept a comma list in `payment_status` (e.g. `payment_status=unpaid,partial`) so one request lists every invoice that still has a debt ("كل الديون" filter)                                                                                                                                                                                                                                            | invoices page                          | `payment_status` accepts `unpaid,partial`                                                                                                                                                                                                                                                                                                           |
| BF-47 | P3  | **Answered in v15:** no unit delete (deactivate instead) and no `products_count`. The delete was dropped from the dashboard                                                                                                                                                                                                                                                                                              | Settings → الوحدات                     | done                                                                                                                                                                                                                                                                                                                                                |
| BF-48 | P2  | **Not in v15:** no `suggested_prices`. Per Saleh (27 Dec, no maths in the UI) a new unit's price box starts empty                                                                                                                                                                                                                                                                                                        | product form                           | closed                                                                                                                                                                                                                                                                                                                                              |
| BF-49 | P3  | **Answered in v15:** reports count `units_sold` in the base unit, with no unit names                                                                                                                                                                                                                                                                                                                                     | reports                                | done                                                                                                                                                                                                                                                                                                                                                |
| BF-50 | P2  | **Answered in v15:** `units` on `POST`/`PUT`/`PATCH /products` (§10a)                                                                                                                                                                                                                                                                                                                                                    | product form                           | done                                                                                                                                                                                                                                                                                                                                                |

Retired with v12: BF-02 (purchases), BF-03 (category key), BF-23 (global search), BF-25 (→ handoff "Also open"), BF-26 (→ [7]), BF-27 (→ [5]), BF-28 and BF-29 (→ v12 prices and [10]), BF-30 (→ cancel, [6]), BF-31 (→ line edits), BF-32 (→ payment status, [3], [11]).
