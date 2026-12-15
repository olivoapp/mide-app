#!/usr/bin/env bash
# Prueba supabase/schema.sql en un Postgres local (base temporal mide_test).
# Uso: bash supabase/tests/run.sh   (necesita psql y un Postgres corriendo)
set -euo pipefail
cd "$(dirname "$0")"
PSQL=${PSQL:-"psql -v ON_ERROR_STOP=1 -q -o /dev/null"}
$PSQL -c 'drop database if exists mide_test' -c 'create database mide_test'
# Como en Supabase: el editor SQL busca en public y extensions.
$PSQL -c 'alter database mide_test set search_path = "$user", public, extensions'
$PSQL -d mide_test -f stub_supabase.sql
$PSQL -d mide_test -f ../schema.sql
$PSQL -d mide_test -f ../schema.sql   # se puede ejecutar dos veces
$PSQL -d mide_test -f tests.sql
$PSQL -d mide_test -f tests_recruit.sql
$PSQL -d mide_test -f tests_payroll.sql
$PSQL -d mide_test -f tests_approval.sql
