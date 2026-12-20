import hashlib
import hmac as _hmac

def hmac_sha256(key, msg):
    return list(_hmac.new(bytes(key), bytes(msg), hashlib.sha256).digest())
