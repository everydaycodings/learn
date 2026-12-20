# Given to you: block(password, salt, iterations, index) returns block number index of PBKDF2-HMAC-SHA-256 as a list of 32 bytes.
# The password and salt are lists of bytes. utf8 turns text into bytes, from_hex turns hex text into bytes and to_hex does the reverse.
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

def block(password, salt, iterations, index):
    u = hmac_sha256(password, salt + list(index.to_bytes(4, "big")))
    t = u
    for _ in range(iterations - 1):
        u = hmac_sha256(password, u)
        t = [a ^ b for a, b in zip(t, u)]
    return t
