# Given to you: sha256hex(text) is the SHA-256 of the text as 64 hex characters.
import hashlib

def sha256hex(text):
    return hashlib.sha256(text.encode()).hexdigest()
