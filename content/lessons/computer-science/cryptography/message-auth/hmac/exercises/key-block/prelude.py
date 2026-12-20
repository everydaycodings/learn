import hashlib

def sha256(data):
    return list(hashlib.sha256(bytes(data)).digest())
