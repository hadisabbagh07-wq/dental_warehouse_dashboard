#!/usr/bin/env bash
# The quality gate (CLAUDE.md). Same script locally and in CI. Every step must pass.
#   scripts/check.sh            all steps
#   scripts/check.sh --no-e2e   skip Playwright (CI runs it in its own job)
set -uo pipefail
cd "$(dirname "$0")/.."

RUN_E2E=1
[[ "${1:-}" == "--no-e2e" ]] && RUN_E2E=0

declare -a NAMES=() RESULTS=()
FAILED=0

step() {
  local name="$1"; shift
  echo
  echo "━━ ${name}"
  local start=$SECONDS
  if "$@"; then
    RESULTS+=("✔ ${name} ($((SECONDS - start))s)")
  else
    RESULTS+=("✖ ${name} ($((SECONDS - start))s)")
    FAILED=1
  fi
  NAMES+=("$name")
}

step "1. typecheck"            npx tsc -b --noEmit
step "2. lint (0 warnings)"    npx eslint . --max-warnings=0
step "3. prettier"             npx prettier --check .
step "4+6. unit tests + coverage ≥ 90% (core)" \
  npx vitest run --coverage --reporter=default --reporter=json --outputFile.json=coverage/vitest-results.json
step "5. test-count floor"     node scripts/check-test-count.mjs coverage/vitest-results.json
step "7. production build"     npm run build --silent
step "8. design tokens / RTL"  node scripts/check-tokens.mjs
step "8b. architecture"        node scripts/check-architecture.mjs
step "9. bundle clean"         node scripts/check-bundle.mjs
step "10. endpoint contract"   node scripts/check-endpoints.mjs
if [[ $RUN_E2E == 1 ]]; then
  step "11. e2e + a11y + visual" scripts/e2e.sh
fi

echo
echo "━━━━━━━━ check.sh summary ━━━━━━━━"
printf '%s\n' "${RESULTS[@]}"
if [[ $FAILED == 0 ]]; then echo "ALL CHECKS PASSED"; else echo "CHECKS FAILED"; fi
exit $FAILED
