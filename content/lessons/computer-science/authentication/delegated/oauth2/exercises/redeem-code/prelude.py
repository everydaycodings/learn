# Given to you: sha256 takes a list of bytes (numbers 0 to 255) and returns its 32 bytes as a list. utf8 turns text into bytes.
# base64url turns a list of bytes into base64url text without padding.
import base64
import hashlib

def sha256(data):
    return list(hashlib.sha256(bytes(data)).digest())

def utf8(text):
    return list(text.encode())

def base64url(data):
    return base64.urlsafe_b64encode(bytes(data)).rstrip(b"=").decode()

import re

# verifier_ok(verifier, challenge) is the check from the last exercise: true when the verifier is well formed and its S256 challenge matches.
def verifier_ok(verifier, challenge):
    return re.fullmatch(r"[A-Za-z0-9\-._~]{43,128}", verifier) is not None and base64url(sha256(utf8(verifier))) == challenge
