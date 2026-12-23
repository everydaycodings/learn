# A whole sign-in in one process: a provider with discovery, signing keys and key rotation, and a relying party that checks everything.
# Then four attacks, printed failing. Both sides share one process so every step can be printed; a real provider is another server reached over https.
# ES256 from the cryptography package. The keys are test keys: anyone can read the private ones here.
import base64
import json
import re
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature

CLIENT = "printshop-web"  # printshop's client_id at example.com
NOW = 1700000100
LEEWAY = 30  # seconds of clock difference we forgive
# Private test keys: d is the secret number, x and y the public point (base64url).
KEYS = {
    "k1": (0xC9AFA9D845BA75166B5C215767B1D6934E50C3DB36E89B127B8A622B120F6721, "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"),  # RFC 6979 appendix A.2.5
    "k2": (0x7F1E3A5C9B2D4E60718293A4B5C6D7E8F90A1B2C3D4E5F60718293A4B5C6D7E8, "nWCYQnDDZvgZXHeQ52gDK5fNpk0grlHHgVExg25hlvI", "9GaO7yy8YpxOXr_hm2YrvtGfWq-ylN1EvMjWx_KYK6I"),
    "o1": (0x3C4D5E6F708192A3B4C5D6E7F8091A2B3C4D5E6F708192A3B4C5D6E7F8091A2B, "1OlbxUJdwIsKjMUzuISEtK6LRzlLXav7lS3dDHC2TE0", "8HXnrvZEL_Ff3nh6AdrgziPvysOIqwYVrwi2ixkAelo"),
}


def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def b64d(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text) or len(text) % 4 == 1:
        return None
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def jwk_of(kid):
    return {"kid": kid, "x": KEYS[kid][1], "y": KEYS[kid][2]}


# @step provider
class Provider:
    def __init__(self, issuer, kid):
        self.issuer, self.active, self.published = issuer, kid, [jwk_of(kid)]  # @note The key it signs with now, and the public keys at its jwks_uri.

    def discovery(self):  # @note The document at /.well-known/openid-configuration. Real ones list many more fields.
        i = self.issuer
        return '{"issuer":"%s","authorization_endpoint":"%s/authorize","token_endpoint":"%s/token","jwks_uri":"%s/jwks.json"}' % (i, i, i, i)

    def rotate(self, kid):  # @note Rotation: publish the new key next to the old one, then start signing with it. The old key stays up until old tokens have expired.
        self.published.append(jwk_of(kid))
        self.active = kid

    def id_token(self, aud, sub, email, nonce):  # @note What the provider does after alice proves who she is: it signs a token for the app that asked, with the nonce the app sent.
        header = '{"alg":"ES256","kid":"%s","typ":"JWT"}' % self.active
        payload = '{"iss":"%s","sub":"%s","aud":"%s","exp":1700000600,"iat":1700000000,"auth_time":1699999950,"nonce":"%s","email":"%s"}' % (self.issuer, sub, aud, nonce, email)
        signing_input = b64e(header.encode()) + "." + b64e(payload.encode())
        der = ec.derive_private_key(KEYS[self.active][0], ec.SECP256R1()).sign(signing_input.encode(), ec.ECDSA(hashes.SHA256()))
        r, s = decode_dss_signature(der)
        return signing_input + "." + b64e(r.to_bytes(32, "big") + s.to_bytes(32, "big"))
# @end


def signature_ok(signing_input, sig, jwk):
    if len(sig) != 64:
        return False
    x, y = (int.from_bytes(b64d(jwk[c]), "big") for c in "xy")
    try:
        public = ec.EllipticCurvePublicNumbers(x, y, ec.SECP256R1()).public_key()
        public.verify(encode_dss_signature(int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")), signing_input.encode(), ec.ECDSA(hashes.SHA256()))
        return True
    except (ValueError, InvalidSignature):
        return False


def validate(token, jwks, issuer, nonce, now):
    """The checks of the previous listing, in the same order. Returns ("", claims) or (reason, None)."""
    parts = token.split(".")
    if len(parts) != 3:
        return "malformed", None
    try:
        header, claims, sig = json.loads(b64d(parts[0])), json.loads(b64d(parts[1])), b64d(parts[2])
    except (TypeError, ValueError):
        return "malformed", None
    if not isinstance(header, dict) or not isinstance(claims, dict) or sig is None:
        return "malformed", None
    if header.get("alg") != "ES256":
        return "algorithm", None
    key = next((k for k in jwks if k["kid"] == header.get("kid")), None)
    if key is None:
        return "unknown key", None
    if not signature_ok(parts[0] + "." + parts[1], sig, key):
        return "bad signature", None
    if claims.get("iss") != issuer:
        return "wrong issuer", None
    aud = claims.get("aud")
    audiences = aud if isinstance(aud, list) else [aud]
    if not audiences or any(a != CLIENT for a in audiences) or claims.get("azp", CLIENT) != CLIENT:
        return "wrong audience", None
    exp = claims.get("exp")
    if not isinstance(exp, int) or isinstance(exp, bool) or now >= exp + LEEWAY:
        return "expired", None
    if claims.get("nonce") != nonce:
        return "nonce mismatch", None
    return "", claims


# ---- The relying party: printshop ----
accounts = []  # {"id", "iss", "sub", "email"}
sessions = []  # one entry per sign-in in progress, kept on the server
cache = {}  # each provider's keys, fetched once
NONCES = ["n-0S6_WzA2Mjf3kQp9XvTg", "n-Bq7LxT0dYv4Hs1mUe8Kc", "n-Zk3Wm9PaR2tN6yJf5DhQ", "n-Hs5Lc8VxB1gT4uQe7Nyr", "n-Pw2Jd6RmK9aY3zFt0XbEg", "n-Ue4Gt7CnA8oL1vSq5IkMw", "n-Rd9Fh2XjB6pV0cYa3TnLs"]  # real ones are random, at least 128 bits


started = []  # numbers of the sign-ins begun so far


# @step relying-party
def begin():  # @note Alice clicks "Sign in with example.com". Printshop picks a state and a nonce, stores them in her session, and sends her to the provider with both.
    n = len(started) + 1
    started.append(n)
    s = {"state": "st-%d" % n, "nonce": NONCES[n - 1]}
    sessions.append(s)
    return s


def callback(p, state, token, by):
    session = next((s for s in sessions if s["state"] == state), None)
    if session is None:  # @note The state must be one this server issued, and it works once. A second use of the same callback finds nothing.
        return "rejected: unknown state"
    sessions.remove(session)
    why, claims = validate(token, cache[p.issuer], p.issuer, session["nonce"], NOW)
    note = ""
    if why == "unknown key":  # @note A key id we have never seen. The provider may have rotated, so fetch its key set again, once, and try again. Never loop.
        cache[p.issuer] = list(p.published)
        note = "rejected: unknown key, refetched %s, " % " ".join(k["kid"] for k in p.published)
        why, claims = validate(token, cache[p.issuer], p.issuer, session["nonce"], NOW)
    if why:
        return note + "rejected: " + why
    found = next((a for a in accounts if (a["email"] == claims.get("email") if by == "email" else (a["iss"], a["sub"]) == (claims["iss"], claims["sub"]))), None)  # @note Who is this? "iss + sub" is the provider and its id for the person. An email is only text the provider put in the token.
    if found is None:
        found = {"id": len(accounts) + 1, "iss": claims["iss"], "sub": claims["sub"], "email": claims.get("email")}
        accounts.append(found)
    return "%saccepted sub=%s, account %d" % (note, claims["sub"], found["id"])
# @end


def show(label, text):
    print("%-15s: %s" % (label, text))


example = Provider("https://accounts.example.com", "k1")
other = Provider("https://login.other.example", "o1")  # a second provider the app also trusts

# Discovery: ask the address, check that the document names the same issuer, then fetch the keys it points to.
doc = json.loads(example.discovery())
show("discovery", "issuer %s, jwks_uri %s" % ("matches" if doc["issuer"] == example.issuer else "DIFFERS", doc["jwks_uri"]))
cache[example.issuer] = list(example.published)
cache[other.issuer] = list(other.published)
show("jwks cache", " ".join(k["kid"] for k in cache[example.issuer]))

a = begin()
first = example.id_token(CLIENT, "248289761001", "alice@example.com", a["nonce"])
show("login 1", callback(example, a["state"], first, "iss+sub"))
show("callback twice", callback(example, a["state"], first, "iss+sub"))  # @note The same callback sent again.

example.rotate("k2")
show("rotated", "example.com signs with %s and publishes %s" % (example.active, " ".join(k["kid"] for k in example.published)))
a = begin()
show("login 2", callback(example, a["state"], example.id_token(CLIENT, "248289761001", "alice@example.com", a["nonce"]), "iss+sub"))

a = begin()
show("other app", callback(example, a["state"], example.id_token("photoprint-app", "248289761001", "alice@example.com", a["nonce"]), "iss+sub"))  # @note A real token from example.com, made for a different app.
a = begin()
show("replayed token", callback(example, a["state"], first, "iss+sub"))  # @note Login 1's genuine token, sent into a new sign-in. Its nonce is the old one.
a = begin()
h, p, _ = first.split(".")
show("unsigned token", callback(example, a["state"], b64e(b64d(h).replace(b"ES256", b"none")) + "." + p + ".", "iss+sub"))  # @note The same token with alg changed to none and the signature removed.

# The account trap. Mallory has an account at the other provider, which lets him write any email he likes.
a = begin()
m = other.id_token(CLIENT, "m-77", "alice@example.com", a["nonce"])
show("by email", callback(other, a["state"], m, "email") + " (account 1 is alice's)")  # @note The token is genuine and valid. Matching on the email hands Mallory alice's account.
a = begin()
show("by iss + sub", callback(other, a["state"], other.id_token(CLIENT, "m-77", "alice@example.com", a["nonce"]), "iss+sub"))  # @note The pair (other provider, m-77) is not alice's pair. Mallory gets a new, empty account.
