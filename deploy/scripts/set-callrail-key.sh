#!/usr/bin/env bash
# Store the CallRail API key for storm-alert texts. One hidden prompt.
# The key is never echoed, logged or left on disk. After saving, the script
# checks the key against CallRail (read-only) and restarts the app.
#
#   bash deploy/scripts/set-callrail-key.sh
set -euo pipefail
PROFILE=${AWS_PROFILE_NAME:-IdeaWorx}
REGION=us-east-2
ID="liftoffsoon/poweredge/production/app"
NAME="liftoffsoon-poweredge-production"
umask 077
F=$(mktemp); PYF=$(mktemp)
trap 'rm -f "$F" "$PYF"' EXIT
[ -r /dev/tty ] || { echo "Run this in the Terminal, not a background shell." >&2; exit 1; }

aws secretsmanager get-secret-value --secret-id "$ID" --query SecretString --output text \
  --profile "$PROFILE" --region "$REGION" > "$F"

cat > "$PYF" <<'PY'
import getpass, json, re, subprocess, sys
path = sys.argv[1]
cur = json.load(open(path))
required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_TOKEN", "PII_KEY", "RESEND_API_KEY"]
if not all(cur.get(k) and cur[k] != "REPLACE_ME" for k in required):
    sys.exit("Stopped: the stored keys look incomplete. Nothing was changed.")
key = getpass.getpass("Paste your CallRail API key (hidden), then press Enter: ").strip()
if not key:
    sys.exit("No key entered. Nothing was changed.")
frm = re.sub(r"\D", "", cur.get("CALLRAIL_TEXT_FROM", ""))[-10:]

def get(url):
    # The key goes to curl on standard input, so it never appears in the process list.
    cfg = 'header = "Authorization: Token token=\\"%s\\""\n' % key
    out = subprocess.run(["curl", "-sS", "-m", "20", "-K", "-", url],
                         input=cfg, capture_output=True, text=True).stdout
    try:
        return json.loads(out)
    except Exception:
        return {}

accounts = get("https://api.callrail.com/v3/a.json").get("accounts") or []
if not accounts:
    sys.exit("CallRail did not accept that key. Nothing was changed.")
found = None
for a in accounts:
    page = get(f"https://api.callrail.com/v3/a/{a['id']}/trackers.json?status=active&per_page=250")
    for t in page.get("trackers") or []:
        if any(re.sub(r"\D", "", n)[-10:] == frm for n in t.get("tracking_numbers") or []):
            found = t
print("Key accepted by CallRail.")
if found:
    print(f"Sending number ...{frm[-4:]} found. Texting enabled on it: {'yes' if found.get('sms_enabled') else 'NO'}")
else:
    print(f"Warning: sending number ...{frm[-4:]} was not found among active numbers.")
cur["CALLRAIL_API_KEY"] = key
json.dump(cur, open(path, "w"))
PY
python3 -I "$PYF" "$F" < /dev/tty

aws secretsmanager put-secret-value --secret-id "$ID" --secret-string "file://$F" \
  --profile "$PROFILE" --region "$REGION" > /dev/null
aws ecs update-service --cluster "$NAME" --service "$NAME" --force-new-deployment \
  --profile "$PROFILE" --region "$REGION" > /dev/null
echo "Saved. The app is restarting to pick it up (about 2 minutes)."
