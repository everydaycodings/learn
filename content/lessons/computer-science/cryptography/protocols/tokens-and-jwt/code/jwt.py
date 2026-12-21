# A JSON Web Token signed with HMAC-SHA-256 (HS256), built from primitives, and a verifier that checks everything itself.
import base64, hashlib, hmac, json, re

KEY = b"demo-hs256-key-not-a-real-secret"  # In production this comes from a secrets manager, never from source code.
ISSUER, AUDIENCE = "https://auth.example.test", "shop-api"
LEEWAY = 30  # seconds of clock skew we forgive


# @step encoding
def b64e(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()  # @note Base64url: 64 safe characters, with - and _ instead of + and /, and no = padding.


def b64d(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text):  # @note Python's own decoder quietly skips characters outside the alphabet. Check the alphabet first. fullmatch, because $ would also allow a trailing newline.
        return None
    try:
        data = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
    except ValueError:
        return None
    return data if b64e(data) == text else None  # @note Encode it again and compare. That refuses a lone last character and leftover bits that are not zero.
# @end


# @step sign
def sign(header, payload):
    signing_input = b64e(header.encode()) + "." + b64e(payload.encode())  # @note The signature covers these exact characters: both parts as base64url, joined by a dot.
    mac = hmac.new(KEY, signing_input.encode(), hashlib.sha256).digest()  # @note HMAC-SHA-256 with a 32-byte key. RFC 7518 asks for a key at least as long as the hash output.
    return signing_input + "." + b64e(mac)
# @end


def read_object(part):
    data = b64d(part)
    if data is None:
        return None
    try:
        value = json.loads(data.decode("utf-8"))
    except (ValueError, RecursionError):  # @note Deeply nested input raises RecursionError, which is not a ValueError.
        return None
    return value if isinstance(value, dict) else None


def verify(token, now):
    # @step shape
    parts = token.split(".")
    if len(parts) != 3:  # @note Exactly three parts. Anything else is not a signed token, so stop before looking inside.
        return "rejected: malformed"
    header, given = read_object(parts[0]), b64d(parts[2])
    if header is None or given is None:
        return "rejected: malformed"
    # @end
    # @step algorithm
    if header.get("alg") != "HS256":  # @note The server decides the algorithm, not the token. "none", "hs256" and "HS512" are all refused.
        return "rejected: algorithm"
    # @end
    # @step signature
    expected = hmac.new(KEY, (parts[0] + "." + parts[1]).encode(), hashlib.sha256).digest()  # @note Compute the signature again from the characters that arrived, not from re-encoded JSON.
    if not hmac.compare_digest(expected, given):  # @note Constant time, and it returns False for a different length instead of raising an error.
        return "rejected: bad signature"
    # @end
    # @step claims
    claims = read_object(parts[1])  # @note Only now is the payload trusted enough to read.
    if claims is None:
        return "rejected: malformed"
    exp = claims.get("exp")
    if type(exp) is not int:  # @note Missing, text, null, a fraction or true all fail. In Python, True is an int, so isinstance(exp, int) would let it through.
        return "rejected: bad exp"
    if now >= exp + LEEWAY:  # @note exp is the first second the token is no longer good. The leeway forgives a clock that is a little off.
        return "rejected: expired"
    if claims.get("iss") != ISSUER:
        return "rejected: wrong issuer"
    if claims.get("aud") != AUDIENCE:  # @note A token made for another service must not work here, even with a real signature.
        return "rejected: wrong audience"
    return f"accepted sub={claims.get('sub')} role={claims.get('role')}"
    # @end


def payload(role="user", aud="shop-api", exp=',"exp":1700000900'):
    return '{"iss":"https://auth.example.test","sub":"alice","aud":"%s","role":"%s","iat":1700000000%s}' % (aud, role, exp)


HEADER = '{"alg":"HS256","typ":"JWT"}'
NOW = 1700000300

# @step demo
token = sign(HEADER, payload())
head, body, signature = token.split(".")
print("token         :", token)

# RFC 7515 appendix A.1: the published example and its key
a1_key = b64d("AyM1SysPpbyDfgZld3umj1qzKObwVMkoqQ-EstJQLr_T-1qS0gZH75aKtMN3Yj0iPS4hcgUuTwjAzZr1Z9CAow")
a1_input = "eyJ0eXAiOiJKV1QiLA0KICJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJqb2UiLA0KICJleHAiOjEzMDA4MTkzODAsDQogImh0dHA6Ly9leGFtcGxlLmNvbS9pc19yb290Ijp0cnVlfQ"
a1_sig = b64e(hmac.new(a1_key, a1_input.encode(), hashlib.sha256).digest())
print("rfc 7515 A.1  :", "ok" if a1_sig == "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk" else "WRONG")  # @note The signature in the RFC's own example, made by our code.

print("genuine       :", verify(token, NOW))
print("edited role   :", verify(head + "." + b64e(payload(role="admin").encode()) + "." + signature, NOW))  # @note Someone changed user to admin and kept the old signature.
print("alg none      :", verify(b64e(b'{"alg":"none","typ":"JWT"}') + "." + b64e(payload(role="admin").encode()) + ".", NOW))  # @note A token that claims to need no signature at all.
print("expired       :", verify(token, NOW + 700))  # @note The same genuine token, 700 seconds later: 1000 seconds after it was made, long past its 900.
print("other aud     :", verify(sign(HEADER, payload(aud="admin-api")), NOW))  # @note Signed with the right key, for a different service.
print("exp as text   :", verify(sign(HEADER, payload(exp=',"exp":"1700000900"')), NOW))
print("no exp        :", verify(sign(HEADER, payload(exp="")), NOW))
print("two parts     :", verify(head + "." + body, NOW))
print("padding added :", verify(token + "=", NOW))  # @note Python's decoder would have accepted this. Ours refuses it.
# @end
