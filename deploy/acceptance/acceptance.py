#!/usr/bin/env python3
"""
PowerEdge acceptance checks for a STAGING host (APP_MODE=staging, isolated database).

Never point this at production: it creates a synthetic lead, booking, inspection
verdict and photo, then removes them.

Usage:
  BASE=http://127.0.0.1:3201 ADMIN_LOGIN_TOKEN=... SETTER_LOGIN_TOKEN=... \
  ADMIN_TOKEN=... PSQL="psql <staging-db-uri>" python3 -I deploy/acceptance/acceptance.py

Login tokens are minted directly in the STAGING database (staging sends no
email, so magic links are not delivered):
  insert into login_tokens (token, email, expires_at)
  values ('<random hex>', '<existing team member email>', now() + interval '20 minutes');

Exits non-zero if any check fails. Prints one line per check; never prints secrets.
"""
import hashlib, json, os, subprocess, sys, time, urllib.request, urllib.error, uuid

BASE = os.environ["BASE"].rstrip("/")
PSQL = os.environ["PSQL"]  # e.g. 'psql -h localhost -p 54322 -U postgres -d poweredge'
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""))

def sql(q):
    out = subprocess.run(PSQL.split() + ["-At", "-c", q], capture_output=True, text=True)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip())
    return out.stdout.strip()

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None

class Session:
    """Carries cookies by hand: the session cookie is Secure (production
    setting), and a local http test run would otherwise drop it."""
    def __init__(self):
        self.cookies = {}
        self.opener = urllib.request.build_opener(NoRedirect())

def session():
    s = Session()
    return s, s.cookies

def req(sess, method, path, body=None, headers=None, raw=False):
    opener = sess.opener
    data = None
    h = dict(headers or {})
    if sess.cookies:
        h["Cookie"] = "; ".join(f"{k}={v}" for k, v in sess.cookies.items())
    if body is not None and not raw:
        data = json.dumps(body).encode(); h.setdefault("Content-Type", "application/json")
    elif body is not None:
        data = body
    r = urllib.request.Request(BASE + path, data=data, method=method, headers=h)
    try:
        resp = opener.open(r, timeout=30)
        status, body, hdrs = resp.status, resp.read(), resp.headers
    except urllib.error.HTTPError as e:
        status, body, hdrs = e.code, e.read(), e.headers
    for c in hdrs.get_all("Set-Cookie") or []:
        k, _, rest = c.partition("=")
        sess.cookies[k.strip()] = rest.split(";", 1)[0]
    return status, body, dict(hdrs)

anon, _ = session()

# 1. Health and mode
s, b, _ = req(anon, "GET", "/api/healthz")
j = json.loads(b or b"{}")
check("healthz 200 with database reachable", s == 200 and j.get("db") == "ok", f"status {s}")
check("staging mode and outbound actions disabled", j.get("mode") == "staging" and j.get("outbound") == "disabled", f"{j.get('mode')}/{j.get('outbound')}")

s, b, _ = req(anon, "GET", "/api/livez")
check("livez 200 (load balancer check, no database)", s == 200 and json.loads(b or b"{}").get("ok") is True, f"status {s}")

# 2. Sign-in with a preserved identity (existing team member, existing role)
def sign_in(token, nxt):
    op, jar = session()
    s, _, h = req(op, "GET", f"/auth/callback?t={token}&next={nxt}")
    return op, jar, s, h

admin, ajar, s, h = sign_in(os.environ["ADMIN_LOGIN_TOKEN"], "/admin/team")
check("admin sign-in sets a session and redirects", s in (302, 303, 307, 308) and bool(ajar), f"status {s}")
s, b, _ = req(admin, "GET", "/admin/team")
check("admin sees team management", s == 200 and b"Add someone" in b, f"status {s}")

setter, sjar, s, _ = sign_in(os.environ["SETTER_LOGIN_TOKEN"], "/admin")
s, b, _ = req(setter, "GET", "/admin/team")
check("knocker does not get team management", b"Add someone" not in b, f"status {s}")

# 3. Existing records load
addr = sql("select address from jobs order by created_at limit 1")
s, b, _ = req(admin, "GET", "/admin/jobs")
check("existing jobs list loads with a known record", s == 200 and (not addr or addr.split(",")[0].encode() in b), f"status {s}")

# 4. Synthetic create / edit / readback (isolated staging data only)
tag = f"aws-staging-{uuid.uuid4().hex[:8]}"
email = f"{tag}@poweredge.test"
s, b, _ = req(anon, "POST", "/api/lead", {"name": f"Staging Test {tag}", "phone": "214-555-0100", "email": email,
                                         "address": "100 Test Lane, Dallas, TX 75206", "service": "roofing"})
check("public lead form accepts a lead", s == 200, f"status {s}")
check("lead reads back from the database", sql(f"select count(*) from leads where email='{email}'") == "1")

s, b, _ = req(admin, "GET", "/api/admin/book")
days = json.loads(b or b"{}").get("days") or []
slot = next((x for d in days for x in (d.get("slots") or d.get("windows") or [])), None)
check("booking windows load", s == 200 and slot is not None, f"status {s}")
job_id = appt_id = None
if slot:
    s, b, _ = req(admin, "POST", "/api/admin/book", {"slot_start": slot["start"], "name": f"Staging {tag}", "phone": "214-555-0101",
                                                    "email": email, "address": "101 Test Lane, Dallas, TX 75206", "note": tag,
                                                    "target_id": "", "job_id": ""})
    j = json.loads(b or b"{}")
    job_id, appt_id = j.get("jobId"), j.get("appointmentId")
    check("booking creates a job and appointment", s == 200 and job_id and appt_id, f"status {s}")
if job_id:
    # File upload and download
    jpeg = bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffdb004300") + os.urandom(512) + bytes.fromhex("ffd9")
    s, b, _ = req(admin, "POST", f"/api/admin/jobs/{job_id}/photos", jpeg, {"Content-Type": "image/jpeg"}, raw=True)
    pid = json.loads(b or b"{}").get("id")
    check("inspection photo uploads", s == 200 and pid, f"status {s}")
    if pid:
        s, b, _ = req(admin, "GET", f"/api/admin/jobs/{job_id}/photos/{pid}")
        check("photo downloads byte-for-byte", s == 200 and hashlib.sha256(b).hexdigest() == hashlib.sha256(jpeg).hexdigest())
    # Edit: record the inspection
    s, b, _ = req(admin, "POST", f"/api/admin/jobs/{job_id}/inspection", {"verdict": "fine", "findings": tag, "homeownerPresent": True})
    check("inspection verdict saves (edit)", s == 200, f"status {s}")
    check("verdict reads back", sql(f"select status||'/'||coalesce(homeowner_present::text,'') from appointments where id='{appt_id}'") == "completed/true")

# 5. Deep links and refresh
for p, want in [("/hail-reports", 200), ("/service-areas/plano", 200), ("/guides/what-is-a-roof-system", 200),
                ("/hail-reports/2020-01-01", 404), ("/definitely-not-a-page", 404)]:
    s, _, _ = req(anon, "GET", p)
    check(f"GET {p} -> {want}", s == want, f"status {s}")
s, b, h = req(admin, "GET", "/sales/doc/09-knocker-door-script.pdf")
check("training PDF served from disk", s == 200 and b[:4] == b"%PDF", f"status {s}")

# 6. API errors
s, _, _ = req(anon, "POST", "/api/admin/knock", {"target_id": "x", "outcome": "not_home"})
check("signed-out API call is refused", s in (401, 403), f"status {s}")
if job_id:
    s, _, _ = req(admin, "POST", f"/api/admin/jobs/{job_id}/inspection", b"{not json", {"Content-Type": "application/json"}, raw=True)
    check("malformed request gets a 400", s == 400, f"status {s}")

# 7. Staging cannot act outside
tok = os.environ["ADMIN_TOKEN"]
for job in ["claim-nurture", "onboarding", "permits-refresh", "radar-refresh", "storm-warnings", "storm-watch"]:
    s, b, _ = req(anon, "POST", f"/api/cron/{job}", {}, {"x-admin-token": tok})
    check(f"scheduled job {job} is off", s == 503 and b'"disabled":true' in b, f"status {s}")

# Cleanup of the synthetic records (staging only)
try:
    if job_id:
        sql(f"delete from job_photos where job_id='{job_id}'; delete from job_events where job_id='{job_id}';"
            f" delete from appointments where id='{appt_id}'; delete from jobs where id='{job_id}';")
    sql(f"delete from leads where email='{email}'; delete from email_log where to_addr like '%{tag}%';")
    check("synthetic records removed", sql(f"select count(*) from leads where email='{email}'") == "0")
except Exception as e:
    check("synthetic records removed", False, str(e)[:120])

failed = [n for n, ok, _ in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} passed")
sys.exit(1 if failed else 0)
