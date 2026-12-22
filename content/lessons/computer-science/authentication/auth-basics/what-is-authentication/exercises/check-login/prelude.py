# Given to you: hmac_hex(secret, text) is the HMAC-SHA-256 of text under secret, as 64 hex characters.
# same_text(a, b) compares two texts in the same time wherever they differ.
import hashlib
import hmac as _hmac

def hmac_hex(secret, text):
    return _hmac.new(secret.encode(), text.encode(), hashlib.sha256).hexdigest()

def same_text(a, b):
    return _hmac.compare_digest(a.encode(), b.encode())
