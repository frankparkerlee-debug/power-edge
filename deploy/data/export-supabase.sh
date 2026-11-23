#!/usr/bin/env bash
# Native, consistent export of PowerEdge production data from Supabase.
#
# Source:  Supabase project "power-edge" (ref yxfamocrgrusrdzhivjf), region
#          ca-central-1, PostgreSQL 17.6. App data lives in schema `public`
#          (42 tables, 6 views, 9 functions). Supabase Auth is unused (0 users).
#          Storage bucket `job-photos` (private).
#
# Needs (never pass secrets on the command line, never echo them):
#   SUPABASE_DB_URL     postgres URI with password. Use the SESSION POOLER URI
#                       from Supabase > Connect (port 5432, IPv4), with sslmode=require.
#   SUPABASE_URL        https://<ref>.supabase.co   (for the Storage export)
#   SUPABASE_SERVICE_ROLE_KEY                        (for the Storage export)
#   OUT_DIR             protected folder OUTSIDE git, e.g. the private handoff folder
#   pg_dump/psql 17.x   (Homebrew: /opt/homebrew/opt/postgresql@17/bin)
#
# Produces in OUT_DIR/<UTC stamp>/:
#   poweredge-public.dump            pg_dump custom format, schema public, data + DDL
#   poweredge-public-schema.sql      schema only, readable
#   row-counts.tsv                   exact count(*) per table, same snapshot window
#   cron-jobs-redacted.tsv           pg_cron job definitions, admin token replaced
#   migrations.tsv                   Supabase migration ledger
#   extensions.tsv, server.txt       engine and extension versions
#   storage/job-photos/...           original photo files + storage-manifest.tsv
#   EXPORT.json                      start/end UTC, versions, counts
#   SHA256SUMS                       checksums of everything above
set -euo pipefail
: "${SUPABASE_DB_URL:?set SUPABASE_DB_URL in the environment}"
: "${OUT_DIR:?set OUT_DIR to a protected folder outside git}"
umask 077
STAMP=$(date -u +%Y-%m-%dT%H-%M-%SZ)
D="$OUT_DIR/$STAMP"
mkdir -p "$D/storage"
START=$(date -u +%FT%TZ)
psql() { command psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 "$@"; }

psql -At -c "select version()" > "$D/server.txt"
psql -At -F $'\t' -c "select extname, extversion from pg_extension order by 1" > "$D/extensions.tsv"
psql -At -F $'\t' -c "select version, name from supabase_migrations.schema_migrations order by version" > "$D/migrations.tsv" 2>/dev/null || echo "(no supabase_migrations ledger on this server)" > "$D/migrations.tsv"
# pg_cron definitions. The commands embed the admin token: redact it.
psql -At -F $'\t' -c "select jobid, jobname, schedule, active,
  regexp_replace(command, '(\"x-admin-token\"\\s*:\\s*\")[^\"]+', '\\1<ADMIN_TOKEN>', 'g')
  from cron.job order by jobid" > "$D/cron-jobs-redacted.tsv" 2>/dev/null || echo "(no pg_cron on this server)" > "$D/cron-jobs-redacted.tsv"

# One consistent snapshot for data + DDL.
pg_dump --dbname="$SUPABASE_DB_URL" --format=custom --compress=9 \
  --no-owner --no-privileges --schema=public --serializable-deferrable \
  --file="$D/poweredge-public.dump"
pg_dump --dbname="$SUPABASE_DB_URL" --schema-only --no-owner --no-privileges \
  --schema=public --file="$D/poweredge-public-schema.sql"

# Exact row counts right after the dump (note: rows written between the dump's
# snapshot and this query make counts differ; compare against the dump with
# restore-verify.sh, which counts inside the restored copy).
psql -At -F $'\t' -c "
  select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text
  from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1" > "$D/row-counts.tsv"

# Storage: original files, not expiring URLs.
if [[ -n "${SUPABASE_URL:-}" && -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then
  printf 'bucket\tpath\tbytes\tsha256\n' > "$D/storage/storage-manifest.tsv"
  { psql -At -F $'\t' -c "select bucket_id, name from storage.objects order by bucket_id, name" 2>/dev/null || true; } | \
  while IFS=$'\t' read -r bucket name; do
    [[ -z "$bucket" ]] && continue
    mkdir -p "$D/storage/$bucket/$(dirname "$name")"
    curl -fsS -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
      "$SUPABASE_URL/storage/v1/object/$bucket/$name" -o "$D/storage/$bucket/$name"
    printf '%s\t%s\t%s\t%s\n' "$bucket" "$name" "$(stat -f%z "$D/storage/$bucket/$name" 2>/dev/null || stat -c%s "$D/storage/$bucket/$name")" \
      "$(shasum -a 256 "$D/storage/$bucket/$name" | cut -d' ' -f1)" >> "$D/storage/storage-manifest.tsv"
  done
  # Map photo rows to files (job_photos.path is the object name in bucket job-photos).
  psql -At -F $'\t' -c "select id, job_id, path, bytes, created_at from public.job_photos order by created_at" > "$D/storage/job_photos-records.tsv"
fi

END=$(date -u +%FT%TZ)
cat > "$D/EXPORT.json" <<JSON
{
  "source": "supabase:yxfamocrgrusrdzhivjf (power-edge, ca-central-1)",
  "schemas": ["public"],
  "export_start_utc": "$START",
  "export_end_utc": "$END",
  "server": "$(head -c 120 "$D/server.txt")",
  "pg_dump": "$(pg_dump --version)",
  "tables": $(wc -l < "$D/row-counts.tsv" | tr -d ' ')
}
JSON
( cd "$D" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 shasum -a 256 > SHA256SUMS )
echo "Export written to $D"
echo "Next: deploy/data/restore-verify.sh against an ISOLATED database."
