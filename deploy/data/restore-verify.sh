#!/usr/bin/env bash
# Restore a PowerEdge export into an ISOLATED database and prove it is usable.
#
# Never point TARGET_DB_URL at production. Typical targets: a throwaway local
# Postgres 17, or the staging RDS instance (LiftOffSoon-PowerEdge-Staging).
#
#   TARGET_DB_URL  postgres URI of an EMPTY database (owner privileges)
#   EXPORT_DIR     one export folder from export-supabase.sh
#   REPO           path to this repository (for scripts/localdb/roles.sql, grants.sql)
#
# Steps: verify checksums -> create Supabase-compatible roles -> pg_restore ->
# grants -> exact row counts inside the restored copy -> compare with the
# export's row-counts.tsv -> foreign keys validated -> RESTORE-REPORT.txt.
set -euo pipefail
: "${TARGET_DB_URL:?}"; : "${EXPORT_DIR:?}"; : "${REPO:?}"
case "$TARGET_DB_URL" in *supabase.co*|*pooler.supabase.com*) echo "Refusing: TARGET_DB_URL looks like Supabase production." >&2; exit 2;; esac
psql() { command psql "$TARGET_DB_URL" -X -v ON_ERROR_STOP=1 "$@"; }
R="$EXPORT_DIR/RESTORE-REPORT.txt"
umask 077
{
  echo "restore_start_utc $(date -u +%FT%TZ)"
  ( cd "$EXPORT_DIR" && shasum -a 256 -c SHA256SUMS --quiet ) && echo "checksums OK"
  psql -q -f "$REPO/scripts/localdb/roles.sql" >/dev/null 2>&1 || echo "roles: already present"
  # A new database already has schema public: restore everything except that
  # one CREATE SCHEMA entry, rather than dropping anything on the target.
  pg_restore -l "$EXPORT_DIR/poweredge-public.dump" | grep -v -E ' SCHEMA - public ' > "$EXPORT_DIR/restore.list"
  pg_restore --dbname="$TARGET_DB_URL" --no-owner --no-privileges --exit-on-error -L "$EXPORT_DIR/restore.list" "$EXPORT_DIR/poweredge-public.dump"
  echo "pg_restore OK"
  psql -q -f "$REPO/scripts/localdb/grants.sql" >/dev/null
  echo "grants OK"
  psql -At -F $'\t' -c "
    select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text
    from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1" > "$EXPORT_DIR/restored-row-counts.tsv"
  if diff -u "$EXPORT_DIR/row-counts.tsv" "$EXPORT_DIR/restored-row-counts.tsv" > "$EXPORT_DIR/row-count-diff.txt"; then
    echo "row counts: identical to export ($(wc -l < "$EXPORT_DIR/restored-row-counts.tsv" | tr -d ' ') tables)"
  else
    echo "row counts: DIFFER (rows written during the export window, or a failed load); see row-count-diff.txt"
  fi
  echo "foreign keys not validated: $(psql -At -c "select count(*) from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' and c.contype='f' and not c.convalidated")"
  echo "foreign keys total: $(psql -At -c "select count(*) from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' and c.contype='f'")"
  echo "sequences: $(psql -At -c "select string_agg(sequencename||'='||coalesce(last_value::text,'null'), ', ') from pg_sequences where schemaname='public'")"
  if [[ -f "$EXPORT_DIR/storage/storage-manifest.tsv" ]]; then
    echo "storage files: $(($(wc -l < "$EXPORT_DIR/storage/storage-manifest.tsv") - 1)) (checksummed in SHA256SUMS)"
  fi
  echo "restore_end_utc $(date -u +%FT%TZ)"
} | tee "$R"
