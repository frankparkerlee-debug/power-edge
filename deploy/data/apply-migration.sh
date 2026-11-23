#!/usr/bin/env bash
# Apply ONE reviewed SQL migration to ONE named database, in a transaction.
# Never run from container start-up. Production today is Supabase; staging is RDS.
#
#   DB_URL=... ./deploy/data/apply-migration.sh supabase/<file>.sql
#
# Conventions in this repo: additive SQL files in supabase/ (ALTER ... ADD
# COLUMN IF NOT EXISTS, CREATE TABLE IF NOT EXISTS). Each production change is
# also recorded in Supabase's migration ledger (supabase_migrations) when it is
# applied through Supabase; record it there or in the release notes.
set -euo pipefail
: "${DB_URL:?set DB_URL}"
FILE=${1:?usage: apply-migration.sh <file.sql>}
grep -qiE '\bdrop\s+(table|schema|database)\b|\btruncate\b' "$FILE" && { echo "Refusing: destructive statement in $FILE. Review and run by hand." >&2; exit 2; }
echo "About to apply $FILE to $(printf '%s' "$DB_URL" | sed -E 's#//[^@]+@#//***@#')"
read -r -p "Type the database host to confirm: " host
printf '%s' "$DB_URL" | grep -q "$host" || { echo "Host mismatch, nothing applied." >&2; exit 3; }
psql "$DB_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f "$FILE"
echo "Applied $FILE at $(date -u +%FT%TZ)"
