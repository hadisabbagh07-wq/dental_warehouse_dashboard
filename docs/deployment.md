# Deployment (Phase 10)

Decided by Saleh on 23 Dec 2026: **Cloudflare Pages**, project `dental-admin`, origin
**`https://dental-admin.pages.dev`**. Cloudflare gave the project **`https://dental-admin-du0.pages.dev`** instead
(the plain name was taken); Saleh kept it on 28 Dec, so that is the production origin. No staging. No own domain yet, so auth stays `bearer` (ADR-0003).
CI deploys `main` after both check jobs pass.

## What gets deployed

`npm run build` → `dist/` (static files only). Every `VITE_*` value is written into the JS at build
time, so nothing secret may ever be a `VITE_*` variable. Cloudflare Pages serves `index.html` for every
unknown path (single-page app) because the build has no `404.html`.

The deploy job (`.github/workflows/ci.yml`, job `deploy`):

1. runs only on a push to `main`, after `check` and `e2e` pass, and only when the repository variable
   `DEPLOY_ENABLED` is `true`;
2. builds with `.env.production` plus `VITE_API_BASE_URL` from the repository variable `PROD_API_BASE_URL`;
3. runs `scripts/check-bundle.mjs` (no fake / MSW / gallery code, no linked source maps);
4. writes `dist/_headers` with `scripts/write-headers.mjs` (below);
5. keeps the source maps as a private CI artifact (30 days) and deletes them from `dist/`;
6. uploads `dist/` with `wrangler pages deploy` (pinned version, run with `npx`; not a project dependency).

## Settings

| Where                                                           | Name                    | Value                                                                       |
| --------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------- |
| GitHub → Settings → Secrets and variables → Actions → Variables | `PROD_API_BASE_URL`     | `https://distinguished-strength-production-e0e9a5e5.up.railway.app/api/v1`  |
| same                                                            | `DEPLOY_ENABLED`        | `true` once the Cloudflare project exists (until then the job is skipped)   |
| same (optional)                                                 | `PROD_IMAGE_ORIGINS`    | only if product photos move to another host, e.g. `https://cdn.example.com` |
| GitHub → Settings → Environments → `production` → Secrets       | `CLOUDFLARE_API_TOKEN`  | API token with **Account → Cloudflare Pages → Edit** only                   |
| same                                                            | `CLOUDFLARE_ACCOUNT_ID` | the Cloudflare account id                                                   |
| Cloudflare → Workers & Pages                                    | project `dental-admin`  | "Direct Upload" project, created by the first CI deploy (no Git connection) |

Per environment:

| Environment | `VITE_API_BASE_URL`                                                        | `VITE_USE_FAKE_DATA` | `VITE_AUTH_MODE` | `VITE_ENABLE_GALLERY` |
| ----------- | -------------------------------------------------------------------------- | -------------------- | ---------------- | --------------------- |
| Production  | `PROD_API_BASE_URL` (above)                                                | `false`              | `bearer`         | `false`               |
| Local       | `.env.development` / `.env.development.local` (`docs/real-api-testing.md`) | `true` or `false`    | `bearer`         | `true`                |

## Backend CORS for production

The line the backend needs in `config/cors.php`:

```php
'allowed_origins' => ['https://dental-admin-du0.pages.dev', 'http://localhost:5173'],
'supports_credentials' => false,
```

then `php artisan config:clear`. Never `*`, never a pattern like `*.pages.dev`.

**On 27 Dec 2026 Railway allowed the old name.** A preflight from `https://dental-admin.pages.dev` got
`access-control-allow-origin: https://dental-admin.pages.dev` (GET and POST, headers `authorization`,
`content-type`, `accept-language`). `http://localhost:5173` is allowed too, and any other origin gets no
CORS header. On 28 Dec `https://dental-admin-du0.pages.dev` got no CORS header yet: the backend must
swap the origin to the line above. The deploy job checks this with the same preflight and does not upload
until the API allows the site origin.

## Security headers (`dist/_headers`)

Generated from `scripts/lib/headers-rules.mjs` (tested in `tests/scripts/headers-rules.test.ts`):

- `Content-Security-Policy`: scripts only from the page origin (no inline, no third party), styles from
  the page plus inline style attributes (charts, popovers), fonts from the page and `data:` (Vite inlines
  the smallest subsets), network calls only to the page and the API origin, images from the page,
  `data:`, `blob:`, the API origin and any `PROD_IMAGE_ORIGINS`, no frames, no plugins. The manifest and
  icons fall under `default-src 'self'`.
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` (no camera, microphone, location).
- `/assets/*`: `Cache-Control: public, max-age=31536000, immutable` (file names are hashed). HTML keeps
  Cloudflare's default revalidation, so a new deploy shows on the next load.

Product photos: v14 returns full URLs under the API host (`/storage/...`), which `img-src` allows. The
backend's `APP_URL` must therefore be the public `https://` Railway address. If it were `http://…` or
`127.0.0.1`, the browser would block the photos (CSP and mixed content). If photos ever move to a bucket
or CDN, set `PROD_IMAGE_ORIGINS` to its origin (https, no path). Several origins are separated by spaces.

Branding (SAHLI): `favicon.svg`, the PNG icons and `manifest.webmanifest` (name "ساحلي — لوحة التحكم",
short name "ساحلي") live in `public/` and are served from the page origin. The two logo marks are small
SVGs inlined as `data:` URIs. No CSP change is needed.

**Checked on 27 Dec 2026:** the production build was served locally with this `_headers` file on
`http://localhost:5173`, against Railway. The login page loads with no CSP error. A wrong password shows
the server's "بيانات الدخول غير صحيحة." (`401 invalid_credentials`), and nothing is written to
`localStorage` or `sessionStorage`.

## Go-live, click by click (Saleh)

### A. Cloudflare: the project and the account ID

1. Sign in at <https://dash.cloudflare.com>.
2. Do not create the project by hand. The dashboard's "Upload your static files" makes a **Worker**
   (`*.workers.dev`), not a Pages project (27 Dec). The first CI deploy creates the Direct Upload Pages
   project itself (`wrangler pages project create dental-admin --production-branch=main`) when it is
   missing, and skips that step when it exists.
3. Before uploading, the deploy job reads the project and stops with an error if its address is not
   exactly `dental-admin-du0.pages.dev` (the address Cloudflare gave and Saleh kept) or its production branch is not `main`. Then the CORS
   origin and these docs must change first.
4. Account ID: on the **Workers & Pages** overview page it is shown on the right as **Account ID**
   (or: account name menu → **Copy account ID**). Copy it.

### B. Cloudflare: API token for CI

1. Top-right profile icon → **My Profile** → **API Tokens** → **Create Token**.
2. **Custom token** → **Get started**.
3. Token name: `github-dental-admin-deploy`.
4. Permissions: **Account** · **Cloudflare Pages** · **Edit**. Nothing else.
5. Account Resources: **Include** · your account.
6. **Continue to summary** → **Create Token** → copy the token (it is shown once).

### C. GitHub: environment secrets

1. Repository → **Settings** → **Environments** → **New environment** → name **`production`** →
   **Configure environment**.
2. Optional: **Deployment branches and tags** → **Selected branches** → add `main`.
3. **Environment secrets** → **Add environment secret**:
   - `CLOUDFLARE_API_TOKEN` = the token from B.6
   - `CLOUDFLARE_ACCOUNT_ID` = the id from A.5

### D. GitHub: repository variables

Repository → **Settings** → **Secrets and variables** → **Actions** → **Variables** tab →
**New repository variable**:

1. `PROD_API_BASE_URL` = `https://distinguished-strength-production-e0e9a5e5.up.railway.app/api/v1`
2. `DEPLOY_ENABLED` = `true` (last, when A–C are done)

### E. First deploy and read-only check

1. Repository → **Actions** → latest **CI** run on `main` → **Re-run all jobs** (or merge the next PR).
   The **deploy (Cloudflare Pages)** job turns green.
2. Open <https://dental-admin-du0.pages.dev>, sign in as super admin and go through
   `docs/real-api-testing.md`, **read-only pages first**. Change data only on test records.
3. Browser dev tools → **Console**: no "Content Security Policy" errors. **Network** → the document
   response shows the `content-security-policy` header.
4. Product photos show on a product page (if not, check the backend `APP_URL`, see above).

## Rollback

Cloudflare → `dental-admin` → Deployments → pick the previous deployment → "Rollback to this
deployment" (about a minute). The dashboard holds no data, so a rollback loses nothing. To stop
deploys, set `DEPLOY_ENABLED` to anything but `true`.

## Later: our own domain

`admin.<domain>` + `api.<domain>` → Sanctum cookie auth (`VITE_AUTH_MODE=cookie`, BF-24 in ADR-0003),
CORS `supports_credentials => true` for `https://admin.<domain>`. Not planned yet.
