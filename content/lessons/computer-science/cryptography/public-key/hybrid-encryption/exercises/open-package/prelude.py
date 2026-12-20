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

def decapsulate(enc, sk):
    if enc < 2 or enc > P - 2:
        return None
    return mod_pow(enc, sk, P)

def derive_key(shared, enc, pk_r):
    return hkdf([shared], [], LABEL + [enc, pk_r], 16)

def counter_nonce(index, last):
    return [0] * 7 + list(index.to_bytes(4, "big")) + [1 if last else 0]

# A small stand-in lock made from HMAC: a stream of HMAC blocks XORed with the message, then a 16-byte HMAC tag over nonce, header and ciphertext.
# The listing in this lesson uses AES-GCM; this is only here so that exercises run in the page.
def be32(n):
    return list(n.to_bytes(4, "big"))

def stream(key, nonce, i):
    return hmac_sha256(key, utf8("ks") + nonce + be32(i))

def tag_of(key, nonce, aad, ct):
    return hmac_sha256(key, utf8("tag") + nonce + be32(len(aad)) + aad + ct)[:16]

# Returns the ciphertext followed by the 16-byte tag.
def aead_seal(key, nonce, aad, pt):
    ct = [b ^ stream(key, nonce, i // 32)[i % 32] for i, b in enumerate(pt)]
    return ct + tag_of(key, nonce, aad, ct)

# Returns the plaintext, or None when the tag does not match.
def aead_open(key, nonce, aad, blob):
    ct, tag = blob[:-16], blob[-16:]
    if tag_of(key, nonce, aad, ct) != tag:
        return None
    return [b ^ stream(key, nonce, i // 32)[i % 32] for i, b in enumerate(ct)]
