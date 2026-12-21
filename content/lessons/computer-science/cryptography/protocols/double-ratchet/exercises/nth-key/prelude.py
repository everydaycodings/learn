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

def chain_step(ck):
    return [hmac_sha256(ck, [1]), hmac_sha256(ck, [2])]
