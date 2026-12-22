import hashlib
import hmac as _hmac

def hmac_sha1(key, msg):
    return list(_hmac.new(bytes(key), bytes(msg), hashlib.sha1).digest())

def to_bytes(text):
    return list(text.encode())

def counter_bytes(counter):
    return [(counter >> (8 * i)) & 255 for i in range(7, -1, -1)]

def truncate(digest):
    offset = digest[-1] & 0x0F
    return ((digest[offset] & 0x7F) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3]

def hotp(key, counter):
    digest = hmac_sha1(to_bytes(key), counter_bytes(counter))
    return str(truncate(digest) % 1000000).zfill(6)

def same_text(a, b):
    return _hmac.compare_digest(a.encode(), b.encode())
