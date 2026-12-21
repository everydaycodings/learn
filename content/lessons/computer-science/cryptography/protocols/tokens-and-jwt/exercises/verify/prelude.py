import base64, hashlib, hmac, re

def utf8(text):
    return list(text.encode("utf-8"))

def base64url_encode(data):
    return base64.urlsafe_b64encode(bytes(data)).rstrip(b"=").decode()

def base64url_decode(part):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", part):
        return None
    try:
        data = base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
    except ValueError:
        return None
    return list(data) if base64url_encode(data) == part else None

def decode_text(part):
    data = base64url_decode(part)
    if data is None:
        return None
    try:
        return bytes(data).decode("utf-8")
    except ValueError:
        return None

def hmac_sha256(key, message):
    return list(hmac.new(bytes(key), bytes(message), hashlib.sha256).digest())

def same_bytes(a, b):
    # Compares without stopping at the first difference. Lists of different length are simply not the same.
    return hmac.compare_digest(bytes(a), bytes(b))
