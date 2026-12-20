import hashlib
import hmac

def hmac_bytes(key, data):
    return list(hmac.new(bytes(key), bytes(data), hashlib.sha256).digest())

def to_hex(b):
    return bytes(b).hex()

def from_hex(s):
    return list(bytes.fromhex(s))
