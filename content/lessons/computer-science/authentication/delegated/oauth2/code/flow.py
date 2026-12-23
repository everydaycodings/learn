# The authorization code flow with PKCE, in one process: example.com's authorization server and photo API, alice's browser and the client printshop.example. Then the attacks. Standard library only.
import base64
import hashlib
import hmac
import re
from urllib.parse import quote

REDIRECT = "https://printshop.example/callback"
EVIL = "https://printshop.example.evil.example/cb"


def sha256(s):
    return hashlib.sha256(s.encode())


def b64url(b):
    return base64.urlsafe_b64encode(bytes(b)).rstrip(b"=").decode()


def query(p):
    return "&".join(f"{k}={quote(v, safe='')}" for k, v in p.items())


def param(url, key):
    for kv in (url.split("?") + [""])[1].split("&"):
        if kv.startswith(key + "="):
            return kv[len(key) + 1:]
    return ""


# @step server
codes = {}
tokens = {}
n = 0


def pretend(prefix):
    global n
    n += 1
    return prefix + sha256(prefix + str(n)).hexdigest()[:16]  # @note Pretend-random so every run prints the same. A real server draws codes and tokens from a secure random generator.


def authorize(q, now):
    if q.get("client_id") != "printshop":
        return {"code": "", "error": "unknown client_id", "by": "client"}
    if q.get("redirect_uri") != REDIRECT:
        return {"code": "", "error": "redirect_uri is not registered", "by": "redirect"}  # @note Exact string match, and alice sees an error page. A server that redirected on a bad redirect_uri would hand the attacker the code.
    if q.get("response_type") != "code":
        return {"code": "", "error": "unsupported_response_type", "by": "response_type"}
    if not q.get("code_challenge") or q.get("code_challenge_method") != "S256":
        return {"code": "", "error": "invalid_request", "by": "pkce"}  # @note PKCE is required for every client. A request without a challenge is refused, so it cannot be downgraded.
    if q.get("scope") != "photos:read":
        return {"code": "", "error": "invalid_scope", "by": "scope"}
    code = pretend("c_")
    codes[code] = {"redirect": q["redirect_uri"], "challenge": q["code_challenge"], "scope": q["scope"], "expires": now + 60, "used": False, "token": ""}  # @note The code is bound to the redirect URI, the challenge and the scope. It lives 60 seconds (RFC 6749 allows at most 10 minutes).
    return {"code": code, "error": "", "by": "", "location": f"{REDIRECT}?code={code}&state={q['state']}"}


def token(f, now):
    def no(error, by):
        return {"access": "", "scope": "", "error": error, "by": by}

    g = codes.get(f.get("code"))
    if g is None:
        return no("invalid_grant", "code")
    if g["used"]:
        tokens[g["token"]]["revoked"] = True  # @note A second use is refused, and the token the first use produced is revoked: someone else may hold it.
        return no("invalid_grant", "once")
    if now >= g["expires"]:
        return no("invalid_grant", "expired")
    if f.get("redirect_uri") != g["redirect"]:
        return no("invalid_grant", "binding")  # @note The token request must repeat the redirect URI of the authorization request.
    v = f.get("code_verifier", "")
    if not re.fullmatch(r"[A-Za-z0-9\-._~]{43,128}", v) or not hmac.compare_digest(g["challenge"], b64url(sha256(v).digest())):
        return no("invalid_grant", "pkce")  # @note S256: hash the verifier and compare with the challenge stored at the start. Only the client that made the verifier can pass.
    g["used"] = True  # @note Marked used only after every check passed, so a thief's wrong guess does not burn alice's code.
    access = pretend("t_")
    g["token"] = access
    tokens[access] = {"scope": g["scope"], "expires": now + 3600, "revoked": False}
    return {"access": access, "scope": g["scope"], "error": "", "by": ""}


def api(access, need, now):
    t = tokens.get(access)
    if t is None or t["revoked"] or now >= t["expires"]:
        return {"status": 401, "text": "invalid_token", "by": "token"}
    if need not in t["scope"].split(" "):
        return {"status": 403, "text": "insufficient_scope", "by": "scopes"}  # @note The token is the whole permission. The API checks the scope it holds on every call.
    return {"status": 200, "text": "beach.jpg, dog.jpg, cake.jpg", "by": ""}
# @end


# @step client
verifier = b64url([116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121])  # @note The RFC 7636 example bytes, so the output can be checked. A real client draws 32 fresh random bytes for every sign-in.
state = b64url([9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 255, 254, 253, 252, 251, 250])
challenge = b64url(sha256(verifier).digest())  # @note BASE64URL(SHA256(verifier)). Only the challenge travels through the browser; the verifier stays in the client.


def request(**over):
    return {"response_type": "code", "client_id": "printshop", "redirect_uri": REDIRECT, "scope": "photos:read", "state": state, "code_challenge": challenge, "code_challenge_method": "S256", **over}


def url():
    return "https://example.com/oauth/authorize?" + query(request())


def finish(cb, now):
    if cb["state"] != state:
        return {"access": "", "scope": "", "error": "refused", "by": "state"}  # @note The state must come back unchanged. A callback that alice's session did not start is dropped before any code is sent anywhere.
    return token({"grant_type": "authorization_code", "code": cb["code"], "client_id": "printshop", "redirect_uri": REDIRECT, "code_verifier": verifier}, now)
# @end


# @step run
NOW = 1700000000


def line(label, text):
    print(f"{label:<18}: {text}")


line("authorize url", url())
a = authorize(request(), NOW)
line("callback", a["location"])
t = finish({"code": param(a["location"], "code"), "state": param(a["location"], "state")}, NOW + 2)
line("access token", f"{t['access']} (scope {t['scope']})")
ok = api(t["access"], "photos:read", NOW + 3)
line("GET /photos", f"{ok['status']} {ok['text']}")


def fresh():
    return authorize(request(), NOW + 10)["code"]


def base(code):
    return {"grant_type": "authorization_code", "code": code, "client_id": "printshop", "redirect_uri": REDIRECT}


r = token(base(fresh()), NOW + 12)  # @note The attacker saw the code in the redirect. He has no verifier.
line("stolen code", f"{r['error']} (stopped by {r['by']})")
r = token({**base(fresh()), "code_verifier": b64url(range(1, 33))}, NOW + 12)
line("wrong verifier", f"{r['error']} (stopped by {r['by']})")
bad = authorize(request(redirect_uri=EVIL), NOW + 10)
line("evil redirect", f"{bad['error']}, nobody is redirected (stopped by {bad['by']})")
r = token({**base(fresh()), "redirect_uri": EVIL, "code_verifier": verifier}, NOW + 12)
line("redirect at token", f"{r['error']} (stopped by {r['by']})")
cb = fresh()
r = finish({"code": cb, "state": ""}, NOW + 12)
line("no state", f"{r['error']} (stopped by {r['by']})")
r = finish({"code": cb, "state": "AAAA"}, NOW + 12)
line("wrong state", f"{r['error']} (stopped by {r['by']})")
again = fresh()
first = finish({"code": again, "state": state}, NOW + 12)
r = finish({"code": again, "state": state}, NOW + 13)
line("code twice", f"{r['error']} (stopped by {r['by']}), first token now {api(first['access'], 'photos:read', NOW + 14)['status']}")
w = api(t["access"], "photos:write", NOW + 15)
line("write scope", f"{w['status']} {w['text']} (stopped by {w['by']})")
q = request()
del q["code_challenge"], q["code_challenge_method"]
np = authorize(q, NOW + 10)
line("no challenge", f"{np['error']} (stopped by {np['by']})")
# @end
