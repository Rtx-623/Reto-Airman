#!/bin/sh
# Corre las pruebas SQL en un PostgreSQL LOCAL (nunca en Supabase).
# Uso: PGHOST=... PGPORT=... PGUSER=postgres sh tests/sql/run.sh
set -e
cd "$(dirname "$0")/../.."
psql -qc "drop database if exists airman_test" -c "create database airman_test" postgres
for f in tests/sql/auth_stub.sql supabase/schema.sql supabase/02_admin_v2.sql \
         supabase/03_nickname.sql supabase/04_batallon.sql supabase/05_consentimiento.sql; do
  psql -q -v ON_ERROR_STOP=1 -d airman_test -f "$f" >/dev/null 2>&1 || { echo "Error al cargar $f"; psql -v ON_ERROR_STOP=1 -d airman_test -f "$f" 2>&1 | grep ERROR; exit 1; }
done
psql -q -v ON_ERROR_STOP=1 -d airman_test -f tests/sql/batallon_test.sql 2>&1 | grep -E "ok ·|FALLA|ERROR|PASARON" | sed 's/^.*NOTICE:  //'
psql -q -v ON_ERROR_STOP=1 -d airman_test -f tests/sql/consent_test.sql 2>&1 | grep -E "ok ·|FALLA|ERROR|PASARON" | sed 's/^.*NOTICE:  //'
