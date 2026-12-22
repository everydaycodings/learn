# Given to you: sha(text) returns the SHA-256 of the text as 64 hex characters.
import hashlib

def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()
