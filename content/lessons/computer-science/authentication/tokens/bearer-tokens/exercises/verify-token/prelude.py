import base64
import hashlib
import hmac as _hmac
import json

def to_bytes(text):
    return list(text.encode())

def b64url(data):
    return base64.urlsafe_b64encode(bytes(data)).rstrip(b"=").decode()

def same_text(a, b):
    return _hmac.compare_digest(a.encode(), b.encode())

# A part of a token as a dict, or None when it is not strict base64url holding a JSON object.
def decode_part(part):
    if len(part) % 4 == 1:
        return None
    try:
        raw = base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
        value = json.loads(raw)
    except ValueError:
        return None
    return value if b64url(raw) == part and isinstance(value, dict) else None

# The signature text for "header.payload": base64url of its HMAC-SHA-256.
def signature_of(text, key):
    return b64url(_hmac.new(key.encode(), text.encode(), hashlib.sha256).digest())

# You wrote this one in the last exercise.
def check_claims(exp, aud, now, want):
    if type(exp) is not int:
        return "bad exp"
    if now >= exp:
        return "expired"
    if aud != want:
        return "wrong audience"
    return "ok"
