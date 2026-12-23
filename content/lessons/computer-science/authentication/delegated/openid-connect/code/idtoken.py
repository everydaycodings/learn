# An ID token checked the way OpenID Connect Core 1.0 section 3.1.3.7 asks, with ES256 signatures from the cryptography package.
# The keys are test keys: anyone can read the private ones here. A real provider keeps its private key in a vault and publishes only the public half.
import base64
import json
import re
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature

ISSUER = "https://accounts.example.com"
CLIENT = "printshop-web"  # printshop's client_id at example.com
NONCE = "n-0S6_WzA2Mjf3kQp9XvTg"  # stored in alice's session before she was sent away
NOW = 1700000100
LEEWAY = 30  # seconds of clock difference we forgive
PRIVATE = {  # private test keys, as numbers (the public halves are derived by the library)
    "k1": 0xC9AFA9D845BA75166B5C215767B1D6934E50C3DB36E89B127B8A622B120F6721,  # RFC 6979 appendix A.2.5
    "k2": 0x7F1E3A5C9B2D4E60718293A4B5C6D7E8F90A1B2C3D4E5F60718293A4B5C6D7E8,
    "mallory": 0x1F2E3D4C5B6A79880716253443526170899A8B7C6D5E4F30211203948576A5B4,
}
# What example.com publishes at its jwks_uri: public keys only, each with a key id.
JWKS = [{"kid": "k1", "x": "YP7UuiVanTHJYet0xjVtaMBJuJI7Yfps5mliLmDyn7Y", "y": "eQP-EAi4vJmkGunpVii8ZPLxsgwtfp9Rd6PClNRGIpk"}]


# @step encoding
def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()  # @note Base64url without padding, as JWS requires.


def b64d(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text) or len(text) % 4 == 1:  # @note Refuse anything the encoder could not have written: padding, spaces, other characters.
        return None
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
# @end


# @step sign
def sign(payload, key="k1", header=None):
    header = header or '{"alg":"ES256","kid":"%s","typ":"JWT"}' % ("k1" if key == "mallory" else key)  # @note The kid in the header says which published key to use. Mallory writes k1 and hopes.
    signing_input = b64e(header.encode()) + "." + b64e(payload.encode())  # @note The signature covers these exact characters.
    der = ec.derive_private_key(PRIVATE[key], ec.SECP256R1()).sign(signing_input.encode(), ec.ECDSA(hashes.SHA256()))
    r, s = decode_dss_signature(der)  # @note The library gives a DER wrapper. JWS wants the two numbers, 32 bytes each, side by side.
    return signing_input + "." + b64e(r.to_bytes(32, "big") + s.to_bytes(32, "big"))
# @end


def signature_ok(signing_input, sig, jwk):
    if len(sig) != 64:
        return False
    x, y = (int.from_bytes(b64d(jwk[c]), "big") for c in "xy")
    try:
        public = ec.EllipticCurvePublicNumbers(x, y, ec.SECP256R1()).public_key()  # @note Refuses a point that is not on the curve.
        public.verify(encode_dss_signature(int.from_bytes(sig[:32], "big"), int.from_bytes(sig[32:], "big")), signing_input.encode(), ec.ECDSA(hashes.SHA256()))
        return True
    except (ValueError, InvalidSignature):
        return False


def validate(token, jwks, nonce, now):
    # @step decode
    parts = token.split(".")
    if len(parts) != 3:  # @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
        return "rejected: malformed"
    try:
        header, claims, sig = json.loads(b64d(parts[0])), json.loads(b64d(parts[1])), b64d(parts[2])
    except (TypeError, ValueError):
        return "rejected: malformed"
    if not isinstance(header, dict) or not isinstance(claims, dict) or sig is None:
        return "rejected: malformed"
    # @end
    # @step signature
    if header.get("alg") != "ES256":  # @note The relying party decides the algorithm, not the token. "none" and "HS256" are both refused.
        return "rejected: algorithm"
    key = next((k for k in jwks if k["kid"] == header.get("kid")), None)  # @note Pick the key by its id. An id we do not know means no key, never a guess.
    if key is None:
        return "rejected: unknown key"
    if not signature_ok(parts[0] + "." + parts[1], sig, key):  # @note The signature is checked on the characters that arrived, with a key we fetched ourselves.
        return "rejected: bad signature"
    # @end
    # @step claims
    if claims.get("iss") != ISSUER:  # @note Exactly the issuer we asked. A token from another provider with a valid signature of its own still fails here.
        return "rejected: wrong issuer"
    aud = claims.get("aud")
    audiences = aud if isinstance(aud, list) else [aud]
    if not audiences or any(a != CLIENT for a in audiences) or claims.get("azp", CLIENT) != CLIENT:  # @note The token must be made for this app and no one else. A token for another app is real, but not for us.
        return "rejected: wrong audience"
    exp = claims.get("exp")
    if not isinstance(exp, int) or isinstance(exp, bool) or now >= exp + LEEWAY:  # @note exp is the first second the token is no longer good.
        return "rejected: expired"
    # @end
    # @step nonce
    if nonce is None or claims.get("nonce") != nonce:  # @note The nonce must be there and equal the one stored in this browser's session. A missing one never matches.
        return "rejected: nonce mismatch"
    return "accepted sub=" + str(claims["sub"])
    # @end


def payload(iss=ISSUER, sub="248289761001", aud=CLIENT, nonce=NONCE):
    nonce = ',"nonce":"%s"' % nonce if nonce else ""
    return '{"iss":"%s","sub":"%s","aud":"%s","exp":1700000600,"iat":1700000000,"auth_time":1699999950%s}' % (iss, sub, aud, nonce)


token = sign(payload())
p = token.split(".")
print('header        :', b64d(p[0]).decode())
print('payload       :', b64d(p[1]).decode())

# RFC 7515 appendix A.3: the published ES256 example and its key, checked by our code
a3_input = "eyJhbGciOiJFUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ"
a3_sig = b64d("DtEhU3ljbEg8L38VWAfUAqOyKAM6-Xx-F4GawxaepmXFCgfTjDxw5djxLa8ISlSApmWQxfKTUJqPP3-Kg6NU1Q")
a3_key = {"x": "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU", "y": "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0"}
print("rfc 7515 A.3  :", "ok" if signature_ok(a3_input, a3_sig, a3_key) else "WRONG")  # @note The signature in the RFC's own example, checked by our code.

def show(label, t, now=NOW):
    print("%-14s: %s" % (label, validate(t, JWKS, NONCE, now)))

show("genuine", token)
show("wrong key", sign(payload(), "mallory"))  # @note Signed with Mallory's key but claiming to be k1.
show("edited sub", p[0] + "." + b64e(payload(sub="1").encode()) + "." + p[2])  # @note Someone changed the user and kept the old signature.
show("alg none", b64e(b'{"alg":"none","kid":"k1","typ":"JWT"}') + "." + p[1] + ".")  # @note A token that says it needs no signature at all.
show("alg HS256", sign(payload(), "k1", '{"alg":"HS256","kid":"k1","typ":"JWT"}'))
show("unknown kid", sign(payload(), "k2"))
show("wrong iss", sign(payload(iss="https://accounts.example.org")))
show("other app", sign(payload(aud="photoprint-app")))  # @note Signed by the right provider, for a different app.
show("expired", token, NOW + 700)  # @note The same genuine token, 700 seconds later.
show("wrong nonce", sign(payload(nonce="n-an-old-one")))
show("no nonce", sign(payload(nonce="")))
