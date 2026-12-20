import hashlib

def sha256(data):
    return list(hashlib.sha256(bytes(data)).digest())

def key_block(key):
    k = sha256(key) if len(key) > 64 else key
    return k + [0] * (64 - len(k))

def xor_pad(block, pad):
    return [x ^ pad for x in block]
