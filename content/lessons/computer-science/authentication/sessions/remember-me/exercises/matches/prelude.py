# Given to you: sha256_hex(text) is the SHA-256 of the text as 64 hex characters, and same(a, b) compares two strings in constant time.
import hashlib
import hmac
import re

def sha256_hex(text):
    return hashlib.sha256(text.encode()).hexdigest()

def same(a, b):
    return hmac.compare_digest(a, b)
