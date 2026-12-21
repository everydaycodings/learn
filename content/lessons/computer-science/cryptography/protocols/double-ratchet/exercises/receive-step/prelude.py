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

def chain_step(ck):
    return [hmac_sha256(ck, [1]), hmac_sha256(ck, [2])]

def take_key(ck, nr, n, skipped, max_skip):
    for i, (k, mk) in enumerate(skipped):
        if k == n:
            return [mk, ck, nr, skipped[:i] + skipped[i + 1:]]
    if n < nr or n - nr > max_skip:
        return None
    stored = list(skipped)
    while nr < n:
        mk, ck = chain_step(ck)
        stored.append([nr, mk])
        nr += 1
    mk, nxt = chain_step(ck)
    return [mk, nxt, nr + 1, stored]

AD0 = utf8("alice+bob ratchet v1")

# The header here is just the message number n. It is not hidden, but it is covered by the check.
def open_message(mk, n, ct):
    return aead_open(mk, [0] * 12, AD0 + [n], ct)
