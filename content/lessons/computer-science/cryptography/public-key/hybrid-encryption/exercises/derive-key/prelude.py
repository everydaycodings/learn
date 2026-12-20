import hashlib
import hmac as _hmac

def hmac_sha256(key, msg):
    return list(_hmac.new(bytes(key), bytes(msg), hashlib.sha256).digest())

def utf8(text):
    return list(text.encode())

def extract(salt, secret):
    return hmac_sha256(salt if salt else [0] * 32, secret)

def expand(prk, info, length):
    out, block, i = [], [], 1
    while len(out) < length:
        block = hmac_sha256(prk, block + info + [i])
        out += block
        i += 1
    return out[:length]

def hkdf(secret, salt, info, length):
    return expand(extract(salt, secret), info, length)

P = 23
G = 5
LABEL = utf8("toy-hybrid v1")
HEADER = utf8("keats.txt")

def mod_pow(base, exp, m):
    r = 1
    for _ in range(exp):
        r = r * base % m
    return r
