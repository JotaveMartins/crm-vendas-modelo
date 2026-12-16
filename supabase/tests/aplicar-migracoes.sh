#!/usr/bin/env bash
# Cria um banco limpo e aplica todas as migrações em ordem. Uso: PGHOST=... PGPORT=... ./supabase/tests/aplicar-migracoes.sh
set -euo pipefail
DIR="$(cd "$(dirname "$0")/../.." && pwd)"
DB="${CRM_TEST_DB:-crm_modelo_teste}"
psql -q -U postgres -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
psql -q -v ON_ERROR_STOP=1 -U postgres -d "$DB" -f "$DIR/supabase/tests/supabase-stubs.sql"
for f in "$DIR"/supabase/migrations/*.sql; do
  echo "== $(basename "$f")"
  psql -q -v ON_ERROR_STOP=1 -U postgres -d "$DB" -f "$f"
done
echo "OK: migrações aplicadas em $DB"
