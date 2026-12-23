# Given to you, so that you can focus on the checks:
# b64url_to_text(part) turns one base64url part of a token into text (it raises ValueError on bad input).
# signature_ok(signing_input, signature, jwk) is True only when the base64url signature is a real ES256 signature (ECDSA on P-256 with SHA-256)
# of the signing input (the first two parts of the token joined by a dot), made by the key in jwk ({"x", "y"}, base64url). It never raises.
import base64
import hashlib
import re

def b64url_to_text(part):
    return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)).decode()

P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff
N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551
B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b
G = (0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5)

def add_points(p, q):
    if p is None:
        return q
    if q is None:
        return p
    if p[0] == q[0] and (p[1] + q[1]) % P == 0:
        return None
    s = (3 * p[0] * p[0] - 3) * pow(2 * p[1], -1, P) % P if p == q else (q[1] - p[1]) * pow(q[0] - p[0], -1, P) % P
    x = (s * s - p[0] - q[0]) % P
    return (x, (s * (p[0] - x) - p[1]) % P)

def times(k, p):
    out = None
    while k:
        if k & 1:
            out = add_points(out, p)
        p = add_points(p, p)
        k >>= 1
    return out

def bytes_of(text):
    if not re.fullmatch(r"[A-Za-z0-9_-]*", text) or len(text) % 4 == 1:
        return None
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))

def signature_ok(signing_input, signature, jwk):
    sig, xb, yb = bytes_of(signature), bytes_of(jwk["x"]), bytes_of(jwk["y"])
    if sig is None or len(sig) != 64 or xb is None or len(xb) != 32 or yb is None or len(yb) != 32:
        return False
    r, s, x, y = (int.from_bytes(v, "big") for v in (sig[:32], sig[32:], xb, yb))
    if not (0 < r < N and 0 < s < N) or (y * y - x * x * x + 3 * x - B) % P != 0:  # the key must be on the curve
        return False
    w = pow(s, -1, N)
    z = int.from_bytes(hashlib.sha256(signing_input.encode()).digest(), "big")
    point = add_points(times(z * w % N, G), times(r * w % N, (x, y)))
    return point is not None and point[0] % N == r
