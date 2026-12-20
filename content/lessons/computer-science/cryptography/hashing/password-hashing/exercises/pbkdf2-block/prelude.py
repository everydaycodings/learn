# Given to you: hmac_sha256(key, message) takes and returns lists of bytes (numbers 0 to 255).
# utf8 turns text into bytes, from_hex turns hex text into bytes and to_hex does the reverse.
import hashlib
import hmac

def hmac_sha256(key, msg):
    return list(hmac.new(bytes(key), bytes(msg), hashlib.sha256).digest())

def to_hex(b):
    return bytes(b).hex()

def utf8(s):
    return list(s.encode())

def from_hex(h):
    return list(bytes.fromhex(h))
