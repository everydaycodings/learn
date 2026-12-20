# Given to you: sha256 takes a list of bytes (numbers 0 to 255) and returns its 32 bytes as a list.
# to_hex writes bytes as hex text, and utf8 turns text into bytes.
import hashlib

def sha256(data):
    return list(hashlib.sha256(bytes(data)).digest())

def to_hex(b):
    return bytes(b).hex()

def utf8(s):
    return list(s.encode())

def from_hex(h):
    return list(bytes.fromhex(h))

def salted_hash(salt, password):
    return to_hex(sha256(salt + utf8(password)))
