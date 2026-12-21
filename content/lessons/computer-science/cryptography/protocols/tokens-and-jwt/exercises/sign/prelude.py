import base64, hashlib, hmac

def utf8(text):
    return list(text.encode("utf-8"))

def base64url(data):
    return base64.urlsafe_b64encode(bytes(data)).rstrip(b"=").decode()

def hmac_sha256(key, message):
    return list(hmac.new(bytes(key), bytes(message), hashlib.sha256).digest())
