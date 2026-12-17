# dental_warehouse_dashboard

Super Admin web dashboard (Arabic, RTL) for the medical & dental supplies warehouse.
React + TypeScript + Vite, on the same Laravel API as the Flutter mobile app. Only `super_admin` accounts can sign in.

> Status: Phase 0a (scaffold, tokens, quality gate). Pages arrive phase by phase, see `docs/plan.md`.

## Docs

- `CLAUDE.md` — standing rules (read first)
- `docs/plan.md` — phased PR plan and open questions
- `docs/api_contract.md` — endpoints used, page/widget mapping, backend follow-ups
- `docs/adr/` — decisions: stack, chart library, auth, fake data
- `docs/design/` — approved design (Option B)

## Requirements

- Node.js 22 LTS (≥ 22.22) and npm
- Docker (only for visual tests, so screenshots match CI)

## Setup

```bash
npm ci
cp .env.example .env.local
npm run dev            # http://localhost:5173
```

## Environment variables

| Variable             | Example                        | Meaning                                                          |
| -------------------- | ------------------------------ | ---------------------------------------------------------------- |
| `VITE_API_BASE_URL`  | `http://127.0.0.1:8000/api/v1` | Laravel API base URL (required unless fake data is on)           |
| `VITE_USE_FAKE_DATA` | `true` / `false`               | `true`: MSW serves realistic Arabic fake data, no backend needed |
| `VITE_AUTH_MODE`     | `bearer` / `cookie`            | Sanctum token (default) or SPA cookie auth (ADR-0003)            |

Only `VITE_*` variables reach the browser; never put secrets in them.

Fake-data login: `superadmin@example.com` / `password` (also `admin@example.com` to see the "super admin only" rejection).

## Scripts

| Script                            | Does                                                                     |
| --------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                     | Vite dev server                                                          |
| `npm run build`                   | Type check + production build to `dist/`                                 |
| `npm run preview`                 | Serve `dist/`                                                            |
| `npm run typecheck`               | `tsc --noEmit`                                                           |
| `npm run lint`                    | ESLint, fails on any warning                                             |
| `npm run format` / `format:check` | Prettier write / check                                                   |
| `npm test`                        | Vitest (unit + integration with MSW)                                     |
| `npm run test:coverage`           | Vitest with coverage thresholds                                          |
| `npm run e2e`                     | Playwright e2e + accessibility + visual tests (Docker)                   |
| `npm run e2e:update`              | Regenerate snapshots — only after Saleh approves the before/after images |
| `npm run check`                   | `scripts/check.sh`: the full quality gate (same as CI)                   |

## Dev-only routes

- `/gallery` — every shared component in every state. Not included in production builds.
