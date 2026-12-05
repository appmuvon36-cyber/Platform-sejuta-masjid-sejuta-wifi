#!/usr/bin/env bash
# Applies every migration to a fresh, disposable local PostgreSQL database and
# runs the P0 test suite. Never point this at a Supabase project.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres infra/supabase/tests/run.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
db="${TEST_DB:-smsw_migration_test}"
psql_cmd=(psql -v ON_ERROR_STOP=1 -q -X)

"${psql_cmd[@]}" -d postgres -c "drop database if exists ${db}" -c "create database ${db}" >/dev/null
"${psql_cmd[@]}" -d "$db" -f "$here/00_supabase_local_stub.sql" >/dev/null
for f in "$here"/../migrations/*.sql; do
  echo "apply $(basename "$f")"
  "${psql_cmd[@]}" -d "$db" -1 -f "$f" >/dev/null
done
"${psql_cmd[@]}" -d "$db" -f "$here/10_p0_workflow_and_rls.sql"
