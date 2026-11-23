#!/usr/bin/env bash
# Fill PowerEdge's AWS app secret by typing each value at a hidden prompt.
# Nothing is echoed, logged, or left on disk. Run it yourself in Terminal:
#
#   bash deploy/scripts/set-secrets.sh            # production
#   bash deploy/scripts/set-secrets.sh staging
#
# Press Enter at any prompt to keep what is already stored.
# Where to find each value:
#   SUPABASE_SERVICE_ROLE_KEY  Supabase > power-edge > Project Settings > API keys > service_role
#   ADMIN_TOKEN                Render > power-edge > Environment (the current value keeps the
#                              database's scheduled jobs working; rotate later, see AWS-HANDOFF.md)
#   RESEND_API_KEY, HUBSPOT_ACCESS_TOKEN, GOOGLE_*, PLAID_*, etc.  Render > Environment
#   PII_KEY                    Enter generates a fresh key. Safe today: no encrypted W-9 or
#                              bank rows exist yet. Paste Render's value if you'd rather keep it.
set -euo pipefail
STAGE=${1:-production}
PROFILE=${AWS_PROFILE_NAME:-IdeaWorx}
REGION=us-east-2
ID="liftoffsoon/poweredge/$STAGE/app"
NAME="liftoffsoon-poweredge-$STAGE"
umask 077
F=$(mktemp)
trap 'rm -f "$F"' EXIT

aws secretsmanager get-secret-value --secret-id "$ID" --query SecretString --output text \
  --profile "$PROFILE" --region "$REGION" > "$F"

PYF=$(mktemp)
trap 'rm -f "$F" "$PYF"' EXIT
cat > "$PYF" <<'PY'
import getpass, json, secrets, base64, sys
path, stage = sys.argv[1], sys.argv[2]
cur = json.load(open(path))
def ask(key, note, default=None, generate=None, visible=False):
    have = cur.get(key) not in (None, "", "REPLACE_ME")
    hint = "set, Enter keeps it" if have else ("Enter = " + ("generate" if generate else (default or "leave empty")))
    prompt = f"{key} ({note}) [{hint}]: "
    v = input(prompt) if visible else getpass.getpass(prompt)
    v = v.strip()
    if v:
        cur[key] = v
    elif not have:
        cur[key] = generate() if generate else (default or "")
print(f"\nPowerEdge {stage} secrets. Values are hidden as you type.\n")
if stage == "production":
    ask("SUPABASE_URL", "not secret", default="https://yxfamocrgrusrdzhivjf.supabase.co", visible=True)
ask("SUPABASE_SERVICE_ROLE_KEY", "required")
ask("ADMIN_TOKEN", "required; current Render value")
ask("PII_KEY", "required", generate=lambda: base64.b64encode(secrets.token_bytes(32)).decode())
ask("RESEND_API_KEY", "required for email")
for k, n in [("RESEND_AUDIENCE_ID", "optional"), ("HUBSPOT_ACCESS_TOKEN", "optional"), ("GOOGLE_SOLAR_API_KEY", "optional"),
             ("GOOGLE_MAPS_API_KEY", "optional"), ("ANTHROPIC_API_KEY", "optional, Coach"), ("BATCHDATA_API_KEY", "optional"),
             ("PLAID_CLIENT_ID", "optional"), ("PLAID_SECRET", "optional"), ("LEAD_WEBHOOK_URL", "optional"), ("JOBBER_API_TOKEN", "optional")]:
    ask(k, n)
ask("CALLRAIL_API_KEY", "optional, storm alert texts; CallRail > Settings > API Keys")
ask("CALLRAIL_TEXT_FROM", "not secret; the 10-digit CallRail number alert texts come from", visible=True)
if not cur.get("COACH_SECRET") or cur["COACH_SECRET"] == "REPLACE_ME":
    cur["COACH_SECRET"] = secrets.token_hex(32)
left = [k for k, v in cur.items() if v == "REPLACE_ME"]
for k in left:
    cur[k] = ""
json.dump(cur, open(path, "w"))
req = ["SUPABASE_SERVICE_ROLE_KEY", "ADMIN_TOKEN", "PII_KEY", "RESEND_API_KEY"]
missing = [k for k in req if not cur.get(k)]
print("\nStill missing (required): " + (", ".join(missing) if missing else "none"))
PY
# Answers come from the keyboard (/dev/tty), not from this script's own input.
[ -r /dev/tty ] || { echo "Run this in an interactive terminal (Terminal app), not a non-interactive shell." >&2; exit 1; }
python3 -I "$PYF" "$F" "$STAGE" < /dev/tty

aws secretsmanager put-secret-value --secret-id "$ID" --secret-string "file://$F" \
  --profile "$PROFILE" --region "$REGION" > /dev/null
echo "Saved $ID."
if aws ecs describe-services --cluster "$NAME" --services "$NAME" --profile "$PROFILE" --region "$REGION" \
     --query 'services[0].status' --output text 2>/dev/null | grep -q ACTIVE; then
  aws ecs update-service --cluster "$NAME" --service "$NAME" --force-new-deployment \
    --profile "$PROFILE" --region "$REGION" > /dev/null
  echo "Restarting the $STAGE tasks so they read the new values (about 2 minutes)."
fi
