# Fingerprints: one mark per recipient, a trace of a leak, and a signed label. Needs: pip install cryptography
import hashlib
import math

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

W, H = 48, 32
MASTER = 20261222
STRENGTH = 4
ALPHA = 1e-6
RECIPIENTS = 8
M32 = 0xFFFFFFFF
SEED = bytes.fromhex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")  # RFC 8032 test seed. A real signing key is random and secret.


def make_picture():
    px, s = [], 12345
    for y in range(H):
        for x in range(W):
            s = (s * 1664525 + 1013904223) & M32
            n = (s >> 24) & 3
            r, g, b = 70 + 3 * y, 120 + 2 * y, 200 + y
            if (x - 36) ** 2 + (y - 8) ** 2 <= 25:
                r, g, b = 240, 200, 70
            tri = abs((x * 2) % 16 - 8)
            if y >= 20 + (tri >> 1):
                r, g, b = 50 + 2 * y - 40, 120 + (tri << 2), 60
            px.append((77 * (r + n) + 150 * (g + n) + 29 * (b + n)) >> 8)
    return px


def mix32(x):
    x &= M32
    x = ((x ^ (x >> 16)) * 0x85EBCA6B) & M32
    x = ((x ^ (x >> 13)) * 0xC2B2AE35) & M32
    return x ^ (x >> 16)


def sign(key, i):
    return 1 if mix32(key + i * 0x9E3779B9) >> 31 else -1


def embed(px, key, strength):
    return [min(255, max(0, v + strength * sign(key, i))) for i, v in enumerate(px)]


def z_score(px, key):
    S = Q = 0
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            i = y * W + x
            v = 4 * px[i] - px[i - 1] - px[i + 1] - px[i - W] - px[i + W]
            S += v * sign(key, i)
            Q += v * v
    return S / math.sqrt(Q)


def tail(z):
    t = z
    for k in range(60, 0, -1):
        t = z + k / t
    return math.exp(-z * z / 2) / math.sqrt(2 * math.pi) / t


def threshold(alpha):
    lo, hi = 3.0, 40.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if tail(mid) > alpha:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# @step copies
def recipient_key(id):
    return mix32(MASTER + (id + 1) * 0x9E3779B1)  # @note One key per recipient, made from the master secret and the recipient's number. Nobody can make another recipient's key without the master.


picture = make_picture()
copies = [embed(picture, recipient_key(id), STRENGTH) for id in range(RECIPIENTS)]  # @note Eight pictures that look the same and differ in a pattern only the owner of the master secret can tell apart.
# @end


# @step trace
LIMIT = threshold(ALPHA / RECIPIENTS)  # @note Eight tries, so each one gets an eighth of the false-alarm budget. Otherwise an innocent recipient would be accused more often than 1 in a million.


def trace(px):
    z = [z_score(px, recipient_key(id)) for id in range(RECIPIENTS)]  # @note Test the leaked picture against every recipient's pattern.
    return z, [id for id in range(RECIPIENTS) if z[id] > LIMIT]  # @note Accuse only those above the limit. The highest score alone proves nothing.
# @end


def brighten(px, d):
    return [min(255, max(0, v + d)) for v in px]


def noise(px, amp):
    return [min(255, max(0, v + mix32(99 + i * 0x9E3779B9) % (2 * amp + 1) - amp)) for i, v in enumerate(px)]


def average(pics):
    return [(2 * sum(p[i] for p in pics) + len(pics)) // (2 * len(pics)) for i in range(len(pics[0]))]  # @note The colluders' attack: average their copies, so each pattern is left at about 1 / (number of colluders) of its strength.


def line(z, ids):
    return " ".join(f"{id}:{z[id]:.2f}" for id in ids)


print(f"copies          : {RECIPIENTS} recipients, strength {STRENGTH}, one pattern each")
leak = noise(brighten(copies[5], 20), 8)
z, accused = trace(leak)
print("leaked copy     : recipient 5's picture, brightened by 20, noise up to 8 added")
print("scores          :", line(z, range(RECIPIENTS)))
print(f"limit           : z above {LIMIT:.2f}")
print("accused         :", accused)
for who in ([2, 6], [2, 5, 6]):
    z, accused = trace(average([copies[i] for i in who]))
    print(f"{', '.join(map(str, who)) + ' average':<16}: accused {accused}, scores {line(z, who)}")


# @step label
def label_for(px):
    return ('{"creator":"Hill Studio","picture_sha256":"' + hashlib.sha256(bytes(px)).hexdigest() + '"}').encode()  # @note The label says who made the picture and holds a SHA-256 hash of every grey value.


private = Ed25519PrivateKey.from_private_bytes(SEED)
public = private.public_key()
label = label_for(copies[5])
signature = private.sign(label)  # @note The signature covers the label exactly. Change one character of it and the check fails.


def label_ok(px, label, signature):
    try:
        public.verify(signature, label)  # @note First check: the label is the one the signer signed.
    except InvalidSignature:
        return False
    return label == label_for(px)  # @note Second check: the label belongs to this picture. A single grey value changed makes the hash differ.
# @end


print("label           :", label.decode())
print("signature       :", signature.hex())
print(f"{'label as sent':<16}: {'accepted' if label_ok(copies[5], label, signature) else 'rejected'}")
bright = brighten(copies[5], 1)
z, accused = trace(bright)
print(f"{'brightened by 1':<16}: label {'accepted' if label_ok(bright, label, signature) else 'rejected'}, mark still names {accused} (z {z[5]:.2f})")
z, accused = trace(copies[5])
print(f"{'label cut off':<16}: nothing to check, mark still names {accused} (z {z[5]:.2f})")
