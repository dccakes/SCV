#!/usr/bin/env bash
set -euo pipefail

# Clone the migrated, seeded database before either server can mutate it.
# Only the disposable CI service uses this database name.
: "${DATABASE_URL:?Missing CI database}"
: "${RUNNER_TEMP:?Missing temporary directory}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'CREATE DATABASE e2e_second TEMPLATE e2e_db'

run_shard() {
  export E2E_SHARD="$1"
  export E2E_AUTH_FILE="$RUNNER_TEMP/auth-$1.json"
  if [[ "$1" == 2 ]]; then
    export DATABASE_URL="${DATABASE_URL%/*}/e2e_second"
  fi
  # Preserve Playwright's GitHub annotations and prefix ordinary output.
  npx playwright test --shard="$1/2" --fail-on-flaky-tests 2>&1 |
    awk -v shard="$1" '/^::/ { print; next } { print "[shard " shard "] " $0; fflush() }'
}

run_shard 1 &
first=$!
run_shard 2 &
second=$!
status=0
wait "$first" || status=1
wait "$second" || status=1
exit "$status"
