import hashlib

def sha256(data):
    return list(hashlib.sha256(bytes(data)).digest())

def utf8(text):
    return list(text.encode("utf-8"))
