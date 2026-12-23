# Given to you: parse_cookie(value) returns [selector, validator] or None, sha256_hex(text) is the SHA-256 as 64 hex characters, and same(a, b) compares two strings in constant time.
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
