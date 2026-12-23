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
