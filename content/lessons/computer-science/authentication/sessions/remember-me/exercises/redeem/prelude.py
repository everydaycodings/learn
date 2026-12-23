# Given to you: decide(rows, cookie, now), the function you just wrote, and parse_cookie(value) which returns [selector, validator] or None, sha256_hex(text) is the SHA-256 as 64 hex characters, and same(a, b) compares two strings in constant time.
import hashlib
import hmac
import re

def sha256_hex(text):
    return hashlib.sha256(text.encode()).hexdigest()

def same(a, b):
    return hmac.compare_digest(a, b)

def parse_cookie(value):
    if not re.fullmatch(r"[0-9a-f]{12}:[0-9a-f]{64}", value):
        return None
    return value.split(":")

def decide(rows, cookie, now):
    p = parse_cookie(cookie)
    if p is None:
        return "malformed"
    row = rows.get(p[0])
    if row is None:
        return "unknown"
    if not same(sha256_hex(p[1]), row[1]):
        return "theft"
    if now >= row[2]:
        return "expired"
    return "ok"
