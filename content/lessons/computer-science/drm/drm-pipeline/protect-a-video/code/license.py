# A Clear Key license server with a gate in front: check the ticket, read the request, check the ticket covers the key, answer with a JWK Set.
import base64, hashlib, hmac, json, re

SECRET = b"lighthouse-demo-secret"  # shared by the film service's backend, which mints tickets, and this server, which checks them
KID = "7c745cac571cf7d74128e25c83c9a84e"  # made up for this course
KEYS = {KID: "8a2f2a112c8b2bb32350df1dc6e93ae1"}  # key ID -> content key
OTHER = "c3a1f07e92b64d58a0e7314b9d26c8f5"  # another film's key ID, which this server does not know
NOW = 1798000010  # the server's clock, in seconds, fixed so every run prints the same

def b64url(hex_text):
    return base64.urlsafe_b64encode(bytes.fromhex(hex_text)).rstrip(b"=").decode()  # @note RFC 4648 section 5 alphabet (- and _), and no = padding at the end.

def unb64url(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text) or len(text) % 4 == 1:
        return None
    raw = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    return raw if base64.urlsafe_b64encode(raw).rstrip(b"=").decode() == text else None  # @note Encoding the result must give the text back: that refuses padding, junk and spare bits.

# @step ticket
def mac(payload):
    return hmac.new(SECRET, payload.encode(), hashlib.sha256).hexdigest()  # @note HMAC-SHA-256 over the text of the claims. Only the backend and this server know the secret.

def mint(user, kid, device, exp, jti):
    payload = "|".join([user, kid, device, str(exp), jti])  # @note The claims: who, which film (by its key ID), which device, when it ends, and a unique ticket ID.
    return payload + "." + mac(payload)

def verify(token, now):
    dot = token.rfind(".")
    claims = token[:dot].split("|")
    if dot < 0 or len(claims) != 5 or not re.fullmatch(r"[0-9]+", claims[3]):
        return None, "bad token"
    if not hmac.compare_digest(mac(token[:dot]), token[dot + 1:]):
        return None, "bad signature"  # @note Constant-time comparison, so the time taken does not tell how many characters matched.
    if now >= int(claims[3]):
        return None, "token expired"  # @note The ticket is good for the seconds before exp. At exp it is already over.
    return claims[1], None
# @end

# @step request
def parse_request(text):
    try:
        req = json.loads(text)
    except ValueError:
        return None, "bad-json"
    if not isinstance(req, dict) or not isinstance(req.get("kids"), list) or not req["kids"] \
            or not all(isinstance(k, str) for k in req["kids"]) or not isinstance(req.get("type"), str):
        return None, "bad-shape"  # @note "kids" must be a non-empty list of strings and "type" a string.
    if req["type"] not in ("temporary", "persistent-license"):
        return None, "bad-type"
    kids = []
    for k in req["kids"]:
        raw = unb64url(k)
        if raw is None or len(raw) != 16:
            return None, "bad-kid"  # @note A key ID is exactly 16 bytes, written in base64url without padding.
        kids.append(raw.hex())
    return (kids, req["type"]), None
# @end

# @step license
def serve(token, text, now):
    ticket_kid, err = verify(token, now)
    if err:
        return 401, err  # @note Ticket first: a request without a good ticket is not even read.
    parsed, err = parse_request(text)
    if err:
        return 400, err
    kids, session_type = parsed
    if any(k != ticket_kid for k in kids):
        return 403, "token does not cover this key ID"  # @note The ticket names one film's key ID. Asking for any other key is refused, even a known one.
    if not all(k in KEYS for k in kids):
        return 404, "unknown-kid"
    keys = [{"kty": "oct", "k": b64url(KEYS[k]), "kid": b64url(k)} for k in kids]  # @note A JWK Set: kty "oct" is a symmetric key, k its value, kid its name.
    return 200, json.dumps({"keys": keys, "type": session_type}, separators=(",", ":"))
# @end

# @step show
def ask(kids, kind="temporary"):
    return json.dumps({"kids": [b64url(k) for k in kids], "type": kind}, separators=(",", ":"))

good = mint("alice", KID, "alice-phone", NOW + 300, "tok-0001")
print("ticket", good)
print("request", ask([KID]))
status, lic = serve(good, ask([KID]), NOW)
print(status, lic)
print("key back", unb64url(json.loads(lic)["keys"][0]["k"]).hex())
cases = [
    ("no ticket", "", ask([KID]), NOW),
    ("edited ticket", good.replace("alice-phone", "mallory-pc"), ask([KID]), NOW),
    ("expired ticket", good, ask([KID]), NOW + 300),
    ("ticket for another film", mint("alice", OTHER, "alice-phone", NOW + 300, "tok-0002"), ask([KID]), NOW),
    ("two keys on one ticket", good, ask([KID, OTHER]), NOW),
    ("ticket for an unknown key", mint("alice", OTHER, "alice-phone", NOW + 300, "tok-0003"), ask([OTHER]), NOW),
    ("bad json", good, "{", NOW),
    ("wrong session type", good, ask([KID], "forever"), NOW),
    ("key ID in hex", good, json.dumps({"kids": [KID], "type": "temporary"}, separators=(",", ":")), NOW),
    ("no key IDs", good, '{"kids":[],"type":"temporary"}', NOW),
]
for label, token, text, now in cases:
    print(f"refused {label}: {' '.join(map(str, serve(token, text, now)))}")
# @end
