#!/usr/bin/env bash
# Runs Playwright inside the official image so screenshots match CI pixel for pixel.
# Inside CI (or any shell already in the image) set E2E_NO_DOCKER=1.
# Pass --update-snapshots ONLY after Saleh approved the before/after images (CLAUDE.md).
set -euo pipefail
cd "$(dirname "$0")/.."

PLAYWRIGHT_VERSION="$(node -p "require('./node_modules/@playwright/test/package.json').version")"
IMAGE="mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble"

if [[ "${E2E_NO_DOCKER:-}" == "1" ]]; then
  exec npx playwright test "$@"
fi

exec docker run --rm --ipc=host --init \
  -v "$PWD":/work -w /work \
  -e CI="${CI:-}" -e HOME=/tmp \
  --user "$(id -u):$(id -g)" \
  "$IMAGE" npx playwright test "$@"
