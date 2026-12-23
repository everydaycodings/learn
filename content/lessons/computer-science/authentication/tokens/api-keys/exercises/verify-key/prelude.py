import zlib

def checksum(text):
    return f"{zlib.crc32(text.encode()):08x}"

import hashlib

def sha256_hex(text):
    return hashlib.sha256(text.encode()).hexdigest()

import hmac

def same_text(a, b):
    return hmac.compare_digest(a.encode(), b.encode())

def check_key(key):
    if key == "":
        return "empty"
    parts = key.split("_")
    shaped = (len(parts) == 5 and parts[0] == "exa" and parts[1] in ("live", "test") and [len(p) for p in parts[2:]] == [8, 40, 8]
              and set("".join(parts[2:])) <= set("0123456789abcdef"))
    if not shaped:
        return "shape"
    return "ok" if checksum(key[:key.rindex("_")]) == parts[4] else "checksum"
