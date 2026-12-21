# Shamir's secret sharing byte by byte over GF(256), splitting a 32-byte key, with checks that catch a wrong share.
# Standard library only. Real splits use secrets.token_bytes (the operating system). test_random is labelled test numbers, so the output is fixed.
import hashlib
import secrets
from itertools import combinations

# @step field
def gf_mul(a, b):
    r = 0
    for _ in range(8):
        if b & 1:
            r ^= a  # @note Adding in this field is XOR, so adding a shifted copy of a is an XOR.
        top = a & 0x80
        a = (a << 1) & 0xFF
        if top:
            a ^= 0x1B  # @note The top bit fell off: reduce by x^8 + x^4 + x^3 + x + 1, the same field as AES.
        b >>= 1
    return r

def gf_inv(a):
    if a == 0:
        raise ValueError("zero has no inverse")
    r, b = 1, a
    for e in (0, 1, 1, 1, 1, 1, 1, 1):  # @note 254 is 11111110 in binary, read from the right: square and multiply gives a^254, and a^255 = 1 for every nonzero a.
        r, b = gf_mul(r, b) if e else r, gf_mul(b, b)
    return r

def evaluate(coefs, x):
    y = 0
    for c in reversed(coefs):
        y = gf_mul(y, x) ^ c
    return y
# @end

# @step split
def split(secret, k, n, random):
    if not secret:
        raise ValueError("empty secret")
    if k < 2:
        raise ValueError("threshold below 2")
    if k > n:
        raise ValueError("threshold above shares")
    if n > 255:
        raise ValueError("more than 255 shares")
    coefs = [random(len(secret)) for _ in range(k - 1)]  # @note One fresh random byte per secret byte for each power of x. Zero is allowed: forcing a nonzero top coefficient would rule out one possible secret.
    return [(k, x, bytes(evaluate([s] + [c[i] for c in coefs], x) for i, s in enumerate(secret))) for x in range(1, n + 1)]  # @note Every byte of the key gets its own polynomial. Share x holds each polynomial's value at x.
# @end

# @step combine
def combine(shares):
    if not shares:
        raise ValueError("no shares")
    k, size = shares[0][0], len(shares[0][2])
    if len(shares) < k:
        raise ValueError("too few shares")
    if any(s[0] != k for s in shares):
        raise ValueError("shares disagree about the threshold")
    if size == 0 or any(len(s[2]) != size for s in shares):
        raise ValueError("shares differ in length")
    xs = [s[1] for s in shares]
    if 0 in xs:
        raise ValueError("x is zero")
    if len(set(xs)) != len(xs):
        raise ValueError("duplicate x")
    weights = []
    for i, xi in enumerate(xs):
        num, den = 1, 1
        for j, xj in enumerate(xs):
            if i != j:
                num = gf_mul(num, xj)
                den = gf_mul(den, xj ^ xi)  # @note Subtracting is XOR in this field, so x_j - x_i is x_j ^ x_i.
        weights.append(gf_mul(num, gf_inv(den)))  # @note The same weights as the prime version, now with GF(256) arithmetic.
    out = bytearray(size)
    for (_, _, y), w in zip(shares, weights):
        for i in range(size):
            out[i] ^= gf_mul(y[i], w)
    return bytes(out)
# @end

# @step check
def commit(share):
    k, x, y = share
    return hashlib.sha256(b"share" + bytes([k, x]) + y).hexdigest()  # @note A public hash of one share. It names the threshold and the position, so a share cannot be moved.

def key_check(key):
    return hashlib.sha256(b"key" + key).hexdigest()  # @note A hash of the rebuilt key. Safe to publish only because the key is 32 random bytes: nobody can search for it.

def first_bad(shares, commits):
    return next((s[1] for s in shares if commits[s[1]] != commit(s)), 0)  # @note Compare each share with the commitment published for its position.
# @end

def attempt(f):
    try:
        return f()
    except ValueError as e:
        return f"refused ({e})"

def test_random():  # TEST ONLY and not random: 29, 102, 175 ... so every language prints the same shares
    state = [0]
    def draw(n):
        out = bytes((state[0] + i) * 73 + 29 & 255 for i in range(n))
        state[0] += n
        return out
    return draw

# @step demo
key = bytes((i * 37 + 11) & 255 for i in range(32))  # a labelled test key, not a real one
shares = split(key, 3, 5, test_random())
commits = {s[1]: commit(s) for s in shares}
print("key (test only)  :", key.hex())
for s in shares:
    print(f"share {s[1]}          :", bytes([s[0], s[1]]).hex() + s[2].hex())
for s in shares:
    print(f"commitment {s[1]}     :", commits[s[1]][:16] + "...")
print("key check        :", key_check(key)[:16] + "...")
for pick in ([0, 2, 4], [1, 3, 4]):
    got = combine([shares[i] for i in pick])
    print("shares", *[i + 1 for i in pick], "    :", "rebuilt, key check", "ok" if key_check(got) == key_check(key) else "FAILED")
good = sum(combine(list(g)) == key for g in combinations(shares, 3))
print(f"all 10 groups    : {good} of 10 rebuild the key")
print("two shares       :", attempt(lambda: combine(shares[:2])))
bent = list(shares)
bent[3] = (3, 4, bytes(b ^ (1 if i == 7 else 0) for i, b in enumerate(shares[3][2])))
print("share 4 changed  :", f"share {first_bad(bent, commits)} does not match its commitment")
print("  no commitments :", "key check fails" if key_check(combine([bent[3], shares[0], shares[1]])) != key_check(key) else "key check passes")
print("empty key        :", attempt(lambda: split(b"", 3, 5, test_random())))
print("threshold 6 of 5 :", attempt(lambda: split(key, 6, 5, test_random())))
print("threshold 1      :", attempt(lambda: split(key, 1, 5, test_random())))
print("duplicate x      :", attempt(lambda: combine([shares[0], shares[1], shares[1]])))
print("x = 0            :", attempt(lambda: combine([shares[0], shares[1], (3, 0, key)])))
print("two lengths      :", attempt(lambda: combine([shares[0], shares[1], (3, 3, key[:5])])))
fresh = split(key, 3, 5, secrets.token_bytes)
again = split(key, 3, 5, secrets.token_bytes)
print("random split     : rebuilt", "yes" if combine(fresh[1:4]) == key else "no", "| same shares as above:", "yes" if fresh == shares else "no", "| two splits equal:", "yes" if fresh == again else "no")
# @end
