# Testing the dashboard against the real API

How to run the dashboard on your machine against the live Laravel server, what the backend must allow (CORS), and a checklist to go through page by page.

> ⚠️ **The live server holds real data.** The actions marked **🔴 changes real data** create, change or delete records, and some can't be undone. Try them only on **test records you created for this** (a test product, a test customer, a test invoice, a test user). Never on real customers, real invoices or the real exchange rate during working hours.

## 1. Setup

1. Install and start once, as usual: `npm ci`.
2. Create **`.env.development.local`** in the repo root. It is git-ignored; never commit it.

   ```dotenv
   VITE_API_BASE_URL=https://distinguished-strength-production-e0e9a5e5.up.railway.app/api/v1
   VITE_USE_FAKE_DATA=false
   VITE_AUTH_MODE=bearer
   VITE_ENABLE_GALLERY=false
   ```

   Use `.env.development.local`, **not** `.env.local`. Vite gives `.env.development` (which sets `VITE_USE_FAKE_DATA=true`) priority over `.env.local`, so a plain `.env.local` would silently keep the fake data. `.env.development.local` wins over both.

3. Run `npm run dev` and open **http://localhost:5173**. The dashboard must be opened at exactly this address, because the backend's CORS list names it.
4. Sign in with a **super admin** account of the live server. Admin and worker accounts are refused with "هذه اللوحة مخصصة للمدير العام فقط" (by design).
5. To go back to the fake data, delete `.env.development.local` (or set `VITE_USE_FAKE_DATA=true`) and restart `npm run dev`.

The token stays in memory + `sessionStorage` (ADR-0003). Closing the tab signs you out.

### See the "real API" look without the server

In fake mode, run this in the browser console, then reload:

```js
sessionStorage.setItem('dw:simulate-real-api', '1');
```

Every fake-only feature then behaves as it does on the real API (section 5). To undo it: `sessionStorage.removeItem('dw:simulate-real-api')`, then reload.

## 2. CORS: what the backend must add

The browser calls the API from another origin (`http://localhost:5173` → `*.up.railway.app`), so Laravel must answer CORS. Without it, every request fails before it reaches Laravel. The dashboard then shows **"تعذّر الاتصال بالخادم"**, with the server's host and a hint about CORS (the browser doesn't tell the page which of the two it was).

In `config/cors.php` (Laravel 11+, `php artisan config:publish cors` if the file is missing):

```php
return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => ['http://localhost:5173'],   // + the dashboard's real domain later
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => false,                  // bearer token, no cookies
];
```

Then `php artisan config:clear` (or redeploy) on Railway.

Check the answer to a preflight request:

```bash
curl -i -X OPTIONS \
  -H 'Origin: http://localhost:5173' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: authorization,content-type,accept-language' \
  https://distinguished-strength-production-e0e9a5e5.up.railway.app/api/v1/auth/login
```

The response must include `Access-Control-Allow-Origin: http://localhost:5173`, and allow the method and those headers.

The dashboard sends these headers: `Authorization`, `Accept`, `Accept-Language`, and `Content-Type` (JSON or multipart). It sends no cookies.

## 3. What to check after each v14 PR

The backend runs API v14 (Postman collection v14, 2026-12-24). Saleh runs these checks on his machine after each PR of the v14 plan is merged; each PR adds its lines here. If a page shows "وصل ردّ غير متوقع من الخادم", open the browser console: a line `API: unexpected response for GET /…: <field path> (<problem>)` names the field that broke (never its value). Send that line with the report.

### PR 27 (merged): products without a maker

- `/products` lists the products imported from Al-Ameen (no manufacturer): the maker is simply left out, no error.
- Their product page shows "—" for the maker, barcode and description.

### PR A: contract, schemas and error codes

- `/products`, a product page, `/categories`, `/invoices` and an invoice page load with no "وصل ردّ غير متوقع" and no `API: unexpected response` line in the console.
- **🔴** Deactivate a **test** admin or worker account (users page), then sign in with it here → "الحساب موقوف" with the server's "هذا الحساب موقوف، راجع المدير." (the server answers this before the dashboard's super-admin check).
- If a signed-in account is deactivated while the dashboard is open, the next page load signs it out with "تم إيقاف هذا الحساب، لذلك خرجت من اللوحة. راجع المدير العام.".
- **🔴** Cancel a test invoice that has a payment → the server's message "على الفاتورة دفعات مسجّلة. أبطِل الدفعات أولاً (سوبر أدمن) ثم ألغِ الفاتورة." and the "إلغاء الدفعات" button.
- Nothing else looks different: the new v14 fields are read but shown only from PR B on.

### PR B: unknown prices show "غير محدد"

- `/products`: a product the server lists with a missing price (for example one created without a second price, or imported from Al-Ameen without a cost) shows **"غير محدد"** in that price's place and in "سعر التكلفة", never "$0.00" or "0 ل.س".
- Its product page shows "غير محدد" in the same tiles. "تعديل المنتج" opens with that price empty, not "0".
- "إيقاف المنتج" / "تفعيل المنتج" on such a product says "أكمل الأسعار غير المحددة من «تعديل المنتج» أولاً…" until PR C (it would send the unknown price back as 0).

### PR G: stock import (المخزون والمشتريات ← استيراد الجرد)

- Prepare an .xlsx with `product_code, quantity, cost` (and `cost_currency` on one row). Put a real code with a new counted quantity, one with a new cost, one unchanged.
- "معاينة الملف": the counts and the table match the file; nothing changes on `/stock` yet.
- "حفظ التعديلات" → confirm: the toast shows the server message; `/stock` shows the counted quantities (replaced, not added), and the product's movements show "جرد من ملف".
- A file with an unknown code or a negative quantity: the wrong rows are listed and "حفظ التعديلات" stays disabled.
- A file without the `cost` column: the server's message shows under the file field.
- A .csv or a file over 5 MB is stopped in the browser. Check the currency of the cost columns for SYP rows (BF-45).

### PR C: product edit with PATCH

- "إيقاف المنتج" / "تفعيل المنتج" works on any product, also one with "غير محدد" prices; the request body is `{ "is_active": false }` only.
- "تعديل المنتج", change one price, save: the request has that price and `price_currency` only.
- Switch to "ليرة": the prices show the server's SYP amounts; save without typing → `{ "price_currency": "syp" }`. Reopen: the form opens in SYP, and the SYP price stays as typed after a rate change.
- Set "أقصى خصم" 10 on the first price: the product page shows "أدنى سعر بيع" from `min_prices` and "أقصى خصم 10%". 150 is refused in the form; clear it → "بلا حد للخصم".
- Description: add, then clear (sent as `null`).
- A product imported without a maker or cost: leave those empty and save other changes; nothing is sent for them.

### PR D: product photos

- "منتج جديد" with 2 photos: the product page shows both, the first as "الصورة الرئيسية"; the list thumbnail is that photo.
- On a product page, "إضافة صور" adds after the current ones; adding past 6 shows the server's `too_many_images` message (the browser stops it first when it can count).
- Move a photo with the arrows: the request has `order` with every photo id. "اجعلها الرئيسية": `{ "primary_id": … }`; the list thumbnail changes.
- Delete the main photo: the confirmation says the next one becomes main, and it does.
- "تعديل المنتج" has no photo field any more; its link goes to the product page.

### PR E: "نقل إلى فئة"

- `/products`: tick 2 products on page 1 and 1 on page 2; the bar says "اخترت 3 منتج".
- "نقل إلى فئة" → a main category and a subcategory → "نقل 3 منتج": one `PATCH /products/bulk` with the 3 ids; the toast names the count and the category from the answer; the rows show the new category and its price names.
- Move to a new main category (key null, PR H): the price names follow its labels after H.
- The page checkbox ticks every row of the page.

### PR H: main categories and their price names

- `/categories`: every card shows "اسما السعرين" from the server's `first_price_label` / `second_price_label` (the six seeded ones read as before: طبيب / عموم, طبيب / طالب …).
- **🔴** "إضافة فئة رئيسية" → leave both price names empty → "اكتب اسم السعر الأول، مثل طبيب." and "… الثاني …" under the fields, nothing sent. Fill name "فئة تجربة", "تجربة 1", "تجربة 2" → "إضافة الفئة الرئيسية": one `POST /categories` without `parent_id`; the new card shows تجربة 1 · تجربة 2 (its `key` is null).
- **🔴** "تعديل الفئة" on that card → change "اسم السعر الثاني" → "حفظ الفئة": the `PUT` body has both labels; the card follows.
- Add a product under it (`/products/new`, that main category): the two price fields are named تجربة 1 / تجربة 2; the list and the product page use the same names. A purchase line for it too.
- A main category with subcategories or products: its delete icon is disabled with "احذف فئاتها الفرعية وانقل منتجاتها أولاً".
- **🔴** Delete the empty "فئة تجربة" (after removing its test product): the dialog says the main category and its price names go; the card disappears. A refusal from the server is shown in the dialog.
- Invoice lines of a new main category show no price name until BF-42 (lines carry `category_key` only, which is null there).
- Product page: a product with **no** max discount on either price shows one line "أدنى سعر بيع لا يوجد حد للخصم"; with one set, the two tiles as before.

### Fake exchange rate 133 (fake data only)

- Nothing changes on the real API: this PR only moves the fake rate to the new pound (133).
- On the real API, check that the rate card and `/exchange-rates` show the server's rate as sent (e.g. `133` or `133.5`, never `13,300`). Check also that SYP amounts on the overview, invoices and debts are the server's own numbers.

## 4. Checklist per page

For each line: what to try → what you should see. **🔴** = changes real data (test records only). If something differs, note the page, what you did, and the Arabic message shown.

Every page should also have:

- a loading skeleton
- an empty state that says what to do next
- an error state with "إعادة المحاولة"
- an offline banner when the network drops

A server error must show the server's Arabic message, never a blank page.

### Login (`/login`)

- Wrong password → the server's Arabic "invalid credentials" message, and the fields are kept.
- An admin or worker account → refused with "هذه اللوحة مخصصة للمدير العام فقط", and nothing stays signed in.
- Server down, wrong `VITE_API_BASE_URL` or CORS missing → "تعذّر الاتصال بالخادم" with the host and the CORS hint.
- Super admin → the overview. Reload the tab: you stay signed in. Close the tab and open it again: you're signed out.

### Overview (`/`)

- KPI row (today / week / month / profit) → server totals in USD and SYP.
- Sales chart → grouped **by week** by default, with a day / week / month switch (v14, PR I). The SYP/USD switch works.
- "سعر الدولار" card → the current rate. "السجل الكامل" opens `/exchange-rates`.
- Rate history card → step line and latest changes; "+N خلال 30 يوماً" only once Railway sends v15 `change_30d` (BF-09).
- Best sellers / most profitable → this month's top products.
- "منتجات راكدة" → up to 4 products not sold for 60 days, each with "آخر بيع منذ N يوماً" from the server (v14, PR I).
- Debts card → total, four age tiles from `/reports/debt-aging` (server labels, USD, invoice count; the bar only once Railway sends v15 `share_percent`), biggest debtors.
- Workers → invoices, sales, share of the month's sales (`sales_share_percent`) and price edits (`edited_lines` from `/reports/price-edits`; a worker not listed shows "لا شيء").
- Low stock → server list; "فاتورة شراء" opens the purchase form.

### Products (`/products`)

- Search (Arabic with or without hamza, code, barcode), main category, subcategory, manufacturer, low stock → the list follows. There is no status filter (BF-11).
- Price names follow the main category (dental طبيب / طالب, labs and human طبيب / عموم, the others صيدلي / عموم). Cost is "سعر التكلفة".
- Product page → prices, stock, movements.
- **🔴** "منتج جديد" → saved with prices exactly as typed. An image can be attached on create.
- **🔴** "تعديل المنتج" → saved. The image block says "تغيير صورة المنتج: غير متاح بعد من الخادم." (BF-14).
- **🔴** Activate / deactivate → the status changes (re-sends the product, BF-34).
- **🔴** Delete → the server refuses a product with sales and shows its message; a test product without sales is deleted.

### Categories (`/categories`)

- Main categories with their price names (the server's labels); "إضافة فئة رئيسية" in the header; delete only on an empty main category (PR H).
- **🔴** Rename a main category, or change its description, order or active flag.
- **🔴** Add / rename / delete a test subcategory. Deleting one with products is refused (icon disabled, "انقل منتجاتها أولاً").

### Stock & purchases (`/stock`, `/stock/purchases`)

- Inventory summary and the stock list; low stock only.
- **🔴** "إضافة مخزون" on a test product → stock goes up (v12 only adds; reason sent as `note`).
- Purchases list and details.
- **🔴** New purchase → saved with the server totals. "تحديث سعر التكلفة" on changes the product cost.
- **🔴** Cancel a purchase → the server refuses if its stock was already sold, and its message is shown.

### Invoices (`/invoices`)

- Filters: number, customer, seller, status, date range and payment status (v14 `date_from`, `date_to`, `payment_status`).
- Details: lines, totals, payments, returns. A replaced invoice links to its replacement.
- No "حذف … من الفاتورة" on lines (line delete is fake-only).
- **🔴** "تغيير حالة الدفع" paid ↔ unpaid (reason required).
- **🔴** Line edits on a final invoice: quantity, price, customer, notes (reason required).
- **🔴** Cancel → refused while it has payments ("إلغاء الدفعات" first) or returns. On a test invoice without payments it is cancelled.
- **🔴** "إلغاء الدفعة" (void a payment, reason required) → can't be undone.

### Customers (`/customers`)

- Search by name, shop or phone. No customer type anywhere, no debt filter and no debt column (BF-37).
- Customer page → balance, store credit, open invoices, payments.
- **🔴** New / edit a test customer → no type or price-tier field is sent.
- **🔴** Delete → refused for a customer with invoices (server message); a test customer without invoices is deleted.

### Debts (`/debts`)

- Totals, "عمر الديون" (four tiles from `/reports/debt-aging`), debtors, invoices with debt, payments.
- **🔴** "تسجيل دفعة" on a test invoice → any amount up to the remaining. More than the remaining is refused with the server's message under the field. Partly paid shows "مدفوعة جزئياً".
- **🔴** Void a payment (reason required) → can't be undone.

### Exchange rate (`/exchange-rates`)

- History table and 90-day chart, with who changed the rate and when.
- **🔴🔴 "تعديل السعر"** → re-prices **every product in SYP** and updates open drafts on the live server. Try it only when nobody is selling, and set the old rate back right after. A rate more than 10% away from the current one shows the typo warning first.

### Users (`/users`)

- List with roles "سوبر أدمن" / "أدمن" / "عامل". Your own row can't be deactivated, and your own role can't be edited.
- No "تغيير كلمة المرور" button (BF-20).
- **🔴** New admin / worker (test account) → saved.
- **🔴** Deactivate a test user → they can't sign in. Check that their mobile app session ends too (BF-39).

### Reports (`/reports`, after PR #22 is merged)

- Sales per day, by worker, by customer, top products, inventory at cost, open debts. Footer totals come from the server.
- Day / week / month grouping and the "الفئات" tab (v14, PR I).
- "طباعة التقرير" → the browser print preview without the sidebar, tabs or filters.

## 5. Fake-only features and how they look on the real API

| Feature                          | Follow-up           | On the real API                       |
| -------------------------------- | ------------------- | ------------------------------------- |
| Product status filter            | BF-11               | hidden                                |
| "بحاجة لإكمال" filter and counts | BF-44 (v15)         | hidden until Railway serves v15       |
| "كل الديون" payment filter       | BF-46 (v15)         | hidden until Railway serves v15       |
| Change a product's image         | BF-14               | "غير متاح بعد من الخادم." in the form |
| Delete an invoice line           | handoff "Also open" | hidden                                |
| Customer debt filter + column    | BF-37               | hidden                                |
| Change a user's password         | BF-20               | hidden                                |
| Debt age bar (tiles are real)    | BF-22 (v15)         | drawn once the server sends shares    |
| Rate change over 30 days         | BF-09 (v15)         | shown once the server sends it        |

The switches live in `src/app/capabilities.ts`. Turn a feature on there once the backend ships its follow-up.

## PR I: reports on v14

Check on the real API:

1. `/reports` → "الزبائن": the list loads (no "وصل ردّ غير متوقع"), and walk-in sales show as one "زبون عابر" row.
2. `/reports` → "المبيعات": switch day / week / month. Months show as month names, weeks start on Saturday.
3. `/reports` → "الفئات": one row per main category, totals from the server.
4. Overview → "منتجات راكدة": products with no sale for 60 days, or "لا توجد منتجات راكدة". The request is `GET /reports/stagnant-products?days=60&per_page=4`.
5. If any report still says "وصل ردّ غير متوقع", the browser console shows `API: unexpected response for GET /reports/…: <field> (<code>)`. Send that line.

Still fake-only after PR I: worker share and price-edit columns (v14 names it `sales_share_percent`; price edits are a separate `/reports/price-edits`), debt aging (`/reports/debt-aging`), rate change over 30 days (no `change` in v14).

## PR K: invoice history and cancel reason

1. Open any final invoice that was never edited → "سجل العمليات" at the bottom says nothing has been cancelled, edited or voided yet.
2. 🔴 On a **test** final invoice, change a quantity with a reason → "سجل العمليات" shows "تعديل الفاتورة", the reason, your name and the time (Damascus), newest first.
3. 🔴 Cancel a **test** invoice with a reason (void its payments first if the server asks) → the top of the page shows "هذه الفاتورة ملغاة" with "سبب الإلغاء: …", who and when. "سجل العمليات" lists the cancel above the voided payments.
4. An invoice cancelled by the mobile app shows the same, with that user's name.

## PR F: "بحاجة لإكمال" (fake-only until BF-44)

On the real API nothing changes: the products page shows no "بحاجة لإكمال" chips, and a `needs=` in the URL is ignored and never sent. Once the backend ships BF-44, set `needsCompletion` in `src/app/capabilities.ts` to on and check:

1. `/products` → the chips "كل المنتجات", "بحاجة لإكمال (N)" and the six reasons, each with the server's count.
2. Pick a reason → the request carries `needs_completion=1&reason=<reason>`, and the list and its total match the chip's count.
3. Press the chosen chip again → every product, no `needs_completion` in the request.

## Invoice list filters: date range and payment status

Check on the real API:

1. `/invoices` → "من تاريخ" and "إلى تاريخ" are shown. Pick a range → the request carries `date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` (never `from` / `to`), and every row's date is inside it (both days included).
2. "حالة الدفع" → "مدفوعة" sends `payment_status=paid`; "غير مدفوعة" sends `payment_status=unpaid` (nothing paid yet); "مدفوعة جزئياً" sends `payment_status=partial` and lists only debts paid in part. A "كل الديون" option waits for BF-46.
3. Reload the page with the filters set → the same filters and results (they live in the URL as `from`, `to`, `payment`).
4. "مسح الفلاتر" → every invoice again, with none of the three params.

## Report wiring: worker share, price edits, debt age, units without cost

Check on the real API:

1. Overview → "أداء العمال هذا الشهر": the "من مبيعات الشهر" column shows each worker's share as a bar and a percent (`sales_share_percent`). The "تعديلات السعر" column shows `edited_lines` from `GET /reports/price-edits?from=…&to=…`; a worker the server doesn't list shows "لا شيء".
2. Overview → "الديون": four tiles with the server's labels ("لحد 30 يوم" … "أكتر من 90 يوم"), each with its USD debt and invoice count. No bar above them yet (v14 has no bucket `share_percent`). The request is `GET /reports/debt-aging`.
3. `/debts` → "عمر الديون" card with the same four tiles.
4. If a product without a cost was sold in the period: the overview "صافي ربح الشهر" card and the margin cell of each report table say "N قطع بدون سعر تكلفة". With every cost known, nothing extra shows.
5. If debt aging or price edits fail, the rest of the card still shows (price edits show "—").

Still missing in v14 (backend requests sent): `share_percent` on each `/reports/debt-aging` bucket (for the bar), and `exchange_rate.change_30d` on `/reports/dashboard` (rate change stays fake-only).

## Branding: ساحلي (SAHLI)

1. The browser tab says "ساحلي — لوحة التحكم" on the login page and "<page> · ساحلي" on inner pages, with the SAHLI favicon.
2. Login: the blue SAHLI mark above the form; the dark panel shows the white mark with "ساحلي".
3. Sidebar: the white SAHLI mark with "ساحلي" and "لوحة التحكم".
4. On the deployed site, the console shows no CSP error for the icons, the manifest or the logos.

## List price vs invoice price

Every figure is read from `GET /reports/dashboard`, `/reports/sales-series` or `/reports/sellers`. The UI does no arithmetic: the difference is `profit.from_price_adjustments` as sent.

1. Overview → "السعر الأساسي وسعر الفاتورة": two tiles, "اليوم" (`today`) and "هذا الشهر" (`period`). Each shows "المبيعات بالسعر الأساسي" (`list_revenue`), "المبيعات بسعر الفاتورة" (`revenue`) and "فرق تعديل الأسعار" (`profit.from_price_adjustments`). The difference is green with "+" when positive, red when negative, and grey at zero. It should equal `revenue − list_revenue` in the response.
2. Overview → "صافي ربح الشهر": below the margin it shows "ربح السعر الأساسي" (`from_list_prices`), "ربح/خسارة تعديل الأسعار" (`from_price_adjustments`, coloured the same way) and "إجمالي الربح" (`total`), in USD.
3. `/reports` (sales) and `/reports/sellers`: the columns read "المبيعات بالسعر الأساسي", "المبيعات بسعر الفاتورة" and "فرق تعديل الأسعار", followed by التكلفة, الربح and الهامش. The footer uses the `/reports/dashboard` period. The other report tabs keep the single "المبيعات" column.
4. If `/reports/dashboard` fails, only the KPI row shows the error and "إعادة المحاولة". The split card hides until the retry succeeds.

## Deploy readiness (checked from the dev container on 27 Dec, no sign-in)

Already passed against Railway. You do not need to repeat these:

- The API host answers over HTTPS. Protected paths (`/auth/me`, `/exchange-rates/current`, `/products`) without a token return `401` with `error_code: unauthenticated` and the Arabic message "انتهت الجلسة، سجّل الدخول مجدداً.".
- `POST /auth/login` with a made-up email returns `401 invalid_credentials`, "بيانات الدخول غير صحيحة.". The dashboard shows that message under the form.
- CORS allowed `https://dental-admin.pages.dev` and `http://localhost:5173` only. The site's address is now `https://dental-admin-du0.pages.dev` (28 Dec), which the backend must allow instead.
- The production build with the generated `_headers` (CSP) loads with no CSP error and talks to Railway.

Everything after signing in still needs your super-admin account, so you run the sections above yourself.

## Units of measure (v15, hidden until Railway serves v15)

Built to v15 §7, behind `capabilities.units`. On 27 Dec Railway still answered 404 for `GET /units`. Until the flag is turned on, check that nothing of it shows:

- [ ] No "الإعدادات" item in the sidebar; opening `/settings/units` shows the not-found page.
- [ ] Stock list, product stock page, products list and product page show the stock number only (no "بالوحدات" line).
- [ ] The stock import page has no base-unit note.
- [ ] Invoice lines show the quantity only (no unit name).
- [ ] The product form has no "الوحدات" section; saving a product sends no `units` field. The product page has no units table.
- [ ] No request to `/units` in the browser's network tab.

Once Railway serves v15 and the flag is on (read-only first):

- [ ] الإعدادات → الوحدات lists `GET /units` (name, status). No delete button.
- [ ] Add a test unit, rename it, deactivate it (write checks: on a test unit only).
- [ ] A product with units shows "بالوحدات: …" under its stock, as in `stock_breakdown`.
- [ ] An invoice sold by the box shows the unit name under the quantity.

## Backend v15: "كل الديون", "بحاجة لإكمال", debt-age bar, 30-day rate change

On 27 Dec Railway still answered 404 for `/products/needs-completion/counts`, so it does not serve v15 yet. Until it does:

- The debt-age bar and "+N خلال 30 يوماً" appear by themselves as soon as the server sends `share_percent` and `exchange_rate.change_30d`. Nothing to switch.
- "كل الديون" and "بحاجة لإكمال" stay hidden. To turn them on, set `allDebtsFilter` and `needsCompletion` to `true` in `src/app/capabilities.ts` (one small PR once `/products/needs-completion/counts` answers 401 without a token).

Once Railway serves v15:

1. Overview → "الديون": a coloured bar above the four age tiles. Its parts follow each bucket's `share_percent` from `GET /reports/debt-aging`. No bar if any bucket lacks it.
2. Overview → "سعر الدولار": "+N خلال 30 يوماً" (or "−N") under the rate, equal to `exchange_rate.change_30d` from `GET /reports/dashboard`. With `0` or `null` nothing shows.
3. After the flags PR, `/invoices` → "حالة الدفع" → "كل الديون": the request carries `status=final&payment_status=unpaid,partial`, and every row is "غير مدفوعة" or "مدفوعة جزئياً". The URL keeps `payment=debt`. Before the flags PR the option is missing and `?payment=debt` shows all invoices.
4. After the flags PR, `/products`: the "بحاجة لإكمال" chips show counts from `GET /products/needs-completion/counts` (same filters as the list, no `page` or `reason`). Choosing a reason sends `needs_completion=1&reason=<r>` on `/products` and does not ask for the counts again. "بحاجة لإكمال (N)" is the number of products with at least one reason, not the sum of the chips.
