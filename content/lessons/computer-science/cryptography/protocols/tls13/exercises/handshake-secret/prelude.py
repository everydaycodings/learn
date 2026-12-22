import hashlib
import hmac as _hmac

def sha256(msg):
    return list(hashlib.sha256(bytes(msg)).digest())

def hmac_sha256(key, msg):
    return list(_hmac.new(bytes(key), bytes(msg), hashlib.sha256).digest())

def hkdf_expand(prk, info, length):
    out, block, i = [], [], 1
    while len(out) < length:
        block = hmac_sha256(prk, block + info + [i])
        out += block
        i += 1
    return out[:length]

def hkdf_label(label, context, length):
    full = list(("tls13 " + label).encode())
    return [length >> 8, length & 255, len(full)] + full + [len(context)] + context

def expand_label(secret, label, context, length):
    return hkdf_expand(secret, hkdf_label(label, context, length), length)

def derive_secret(secret, label, messages):
    return expand_label(secret, label, sha256(messages), 32)

def extract(salt, ikm):
    return hmac_sha256(salt, ikm)
