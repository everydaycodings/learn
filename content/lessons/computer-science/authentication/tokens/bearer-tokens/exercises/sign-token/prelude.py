import base64
import hashlib
import hmac as _hmac

def to_bytes(text):
    return list(text.encode())

def b64url(data):
    return base64.urlsafe_b64encode(bytes(data)).rstrip(b"=").decode()

def hmac_sha256(key, msg):
    return list(_hmac.new(bytes(key), bytes(msg), hashlib.sha256).digest())

def same_text(a, b):
    return _hmac.compare_digest(a.encode(), b.encode())
