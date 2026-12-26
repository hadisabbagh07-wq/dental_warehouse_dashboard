# Deployment (Phase 10)

Decided by Saleh on 23 Dec 2026: **Cloudflare Pages**, project `dental-admin`, origin
**`https://dental-admin.pages.dev`**. No staging. No own domain yet, so auth stays `bearer` (ADR-0003).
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

| Where                                                           | Name                    | Value                                                                      |
| --------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| GitHub → Settings → Secrets and variables → Actions → Variables | `PROD_API_BASE_URL`     | `https://distinguished-strength-production-e0e9a5e5.up.railway.app/api/v1` |
| same                                                            | `DEPLOY_ENABLED`        | `true` once the Cloudflare project exists (until then the job is skipped)  |
| GitHub → Environments → `production` → Secrets                  | `CLOUDFLARE_API_TOKEN`  | API token with **Account → Cloudflare Pages → Edit** only                  |
| same                                                            | `CLOUDFLARE_ACCOUNT_ID` | the Cloudflare account id                                                  |
| Cloudflare → Workers & Pages                                    | project `dental-admin`  | "Direct Upload" project (no Git connection: CI uploads)                    |

Per environment:

| Environment | `VITE_API_BASE_URL`                                                        | `VITE_USE_FAKE_DATA` | `VITE_AUTH_MODE` | `VITE_ENABLE_GALLERY` |
| ----------- | -------------------------------------------------------------------------- | -------------------- | ---------------- | --------------------- |
| Production  | `PROD_API_BASE_URL` (above)                                                | `false`              | `bearer`         | `false`               |
| Local       | `.env.development` / `.env.development.local` (`docs/real-api-testing.md`) | `true` or `false`    | `bearer`         | `true`                |

## Backend CORS for production

The backend adds the exact origin `https://dental-admin.pages.dev` to `allowed_origins` in
`config/cors.php` (next to `http://localhost:5173`), keeps `supports_credentials => false`, and runs
`php artisan config:clear`. Never `*`, never a pattern like `*.pages.dev`.

## Security headers (`dist/_headers`)

Generated from `scripts/lib/headers-rules.mjs` (tested in `tests/scripts/headers-rules.test.ts`):

- `Content-Security-Policy`: scripts only from the page origin (no inline, no third party), styles from
  the page plus inline style attributes (charts, popovers), fonts from the page and `data:` (Vite inlines
  the smallest subsets), network calls only to the page and the API origin, images from the page,
  `data:`, `blob:` and the API origin, no frames, no plugins.
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` (no camera, microphone, location).
- `/assets/*`: `Cache-Control: public, max-age=31536000, immutable` (file names are hashed). HTML keeps
  Cloudflare's default revalidation, so a new deploy shows on the next load.

If product images turn out to be served from another host (storage bucket), add that origin to `img-src`.

Branding (SAHLI): `favicon.svg`, the PNG icons and `manifest.webmanifest` live in `public/` and are served from the page origin (`img-src 'self'`; the manifest falls under `default-src 'self'`). The two logo marks are small SVGs that Vite inlines as `data:` URIs, which `img-src` already allows. No CSP change is needed.

## Go-live (first run, read-only first)

1. Saleh OKs → create the `dental-admin` project in Cloudflare, add the secrets and variables, set
   `DEPLOY_ENABLED=true`.
2. Backend adds the CORS origin.
3. Re-run the latest `main` CI (or merge the next PR) → the deploy job publishes.
4. Open `https://dental-admin.pages.dev`, sign in as super admin, and go through
   `docs/real-api-testing.md` **read-only pages first**; data-changing actions only on test records.
5. In the browser dev tools: no CSP errors in the console, `_headers` present on the document response.

## Rollback

Cloudflare → `dental-admin` → Deployments → pick the previous deployment → "Rollback to this
deployment" (about a minute). The dashboard holds no data, so a rollback loses nothing. To stop
deploys, set `DEPLOY_ENABLED` to anything but `true`.

## Later: our own domain

`admin.<domain>` + `api.<domain>` → Sanctum cookie auth (`VITE_AUTH_MODE=cookie`, BF-24 in ADR-0003),
CORS `supports_credentials => true` for `https://admin.<domain>`. Not planned yet.
