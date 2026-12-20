import hashlib
import hmac as _hmac

def hmac_hex(secret, text):
    return _hmac.new(secret.encode(), text.encode(), hashlib.sha256).hexdigest()

def same_text(a, b):
    return _hmac.compare_digest(a.encode(), b.encode())
