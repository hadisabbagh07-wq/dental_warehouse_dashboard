# ADR-0004: Fake data strategy

- Status: Accepted (2026-12-16)
- Date: 2026-12-16

## Context

The dashboard must run fully without the backend (`VITE_USE_FAKE_DATA=true`), cover widgets whose endpoints do not exist yet (Backend follow-ups), and give tests realistic Arabic data. The brief asks for repo interfaces with HTTP + Fake implementations **and** MSW.

## Decision

One fake backend, two ways to reach it:

```
src/fake/                (dev + test only, never in the production bundle)
  db/                    in-memory tables seeded with realistic Arabic data (seeded RNG → deterministic)
  money.ts               bigint minor units (cents, piastres): fakes may compute, the real app never does
  handlers/<feature>.ts  MSW handlers: same paths, envelope, error codes and pagination as docs/api_contract.md
  scenarios.ts           named states: empty, low-stock, many-debtors, server-error, slow, offline
  FOLLOW_UPS.ts          list of [fake-only] endpoints/fields, cross-checked with the contract
```

- **Repos**: each feature has `repo/<Name>Repo.ts` (interface), `repo/Http<Name>Repo.ts` (axios + zod) and `repo/Fake<Name>Repo.ts`.
  - `Fake*Repo` reads `src/fake/db` directly: used by fast unit tests of hooks/components and by the `/gallery`.
  - In dev with `VITE_USE_FAKE_DATA=true` the app uses the **Http** repos and MSW (browser service worker) answers them, so the real client, interceptors, envelope parsing and zod schemas run every day.
  - Vitest integration tests use **Http** repos + MSW node server; Playwright e2e/visual tests run the dev build with MSW and a fixed clock (`page.clock`, 2026-12-16 10:00 Asia/Damascus).
- `src/app/repos.ts` is the single place that picks implementations. The fake branch is loaded with `if (import.meta.env.VITE_USE_FAKE_DATA === 'true') await import('../fake/…')`; in the production build the flag is a constant `false`, so Rollup drops it.
- Every fake response is validated by the same zod schema as real data in tests, so fakes cannot drift from the contract.

## Checks

- `scripts/check-bundle.mjs`: production `dist/` must not contain `mockServiceWorker.js`, the marker strings `__FAKE_DB__`/`__GALLERY__`, or the `msw` package.
- `scripts/check-endpoints.mjs`: every path in `src/features/*/api/endpoints.ts` and `src/fake/handlers` appears in `docs/api_contract.md`.

## Consequences

- Fake data is written once and reused by unit, integration, e2e, visual tests and the gallery.
- Widgets that depend on a backend follow-up work on fakes. Against the real API, while the endpoint or field is still missing, the widget shows a neutral "غير متاح بعد" state, never fake numbers.
