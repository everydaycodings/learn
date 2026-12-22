import hashlib
import hmac
import secrets
from math import gcd

from cryptography.hazmat.primitives.asymmetric import rsa

CHANNEL_KEY = b"key shared by the owner and the server"

# @step keygen
def keygen():
    nums = rsa.generate_private_key(65537, 2048).private_numbers()  # @note OpenSSL finds two random 1024-bit primes and checks they are prime. Writing your own prime search is a mistake.
    p, q = nums.p, nums.q
    n = p * q  # @note 2048 bits: about 112 bits of security, the smallest size current guidance accepts.
    assert gcd(n, (p - 1) * (q - 1)) == 1
    lam = (p - 1) * (q - 1) // gcd(p - 1, q - 1)
    return n, lam, pow(lam, -1, n)
# @end

# @step encrypt
def encrypt(n, m):
    if not 0 <= m < n:
        raise ValueError("message must be below n")  # @note A number of n or more would wrap round and decrypt as something else.
    while True:
        r = secrets.randbelow(n - 1) + 1  # @note A fresh random r each time, from the operating system's secure source.
        if gcd(r, n) == 1:
            break
    n2 = n * n
    return (1 + m * n) * pow(r, n, n2) % n2
# @end

# @step add
def add(n, c1, c2):
    return c1 * c2 % (n * n)
# @end

# @step decrypt
def decrypt(n, lam, mu, c):
    if not 0 < c < n * n or gcd(c, n) != 1:
        raise ValueError("not a ciphertext")  # @note Zero, or a multiple of p or q, is not a valid ciphertext. Refuse it before doing sums with it.
    return (pow(c, lam, n * n) - 1) // n * mu % n
# @end

# @step tag
def tag(c):
    return hmac.new(CHANNEL_KEY, str(c).encode(), hashlib.sha256).digest()  # @note A MAC over the exact ciphertext. It stops changes in transit; it cannot prove the server added honestly.

def accept(c, t):
    return hmac.compare_digest(tag(c), t)  # @note Constant-time comparison of the two tags.
# @end

n, lam, mu = keygen()
print(f"modulus n: {n.bit_length()} bits, ciphertext: at most {((n * n).bit_length() + 7) // 8} bytes")
a, b = encrypt(n, 123456), encrypt(n, 654321)
s = add(n, a, b)
t = tag(s)
print(f"sum decrypts to {decrypt(n, lam, mu, s)}")
print(f"same message twice, same ciphertext: {str(encrypt(n, 5) == encrypt(n, 5)).lower()}")
mauled = add(n, s, encrypt(n, 1000))
print(f"mauled result without a tag decrypts to {decrypt(n, lam, mu, mauled)}")
print(f"mauled result with a tag: {'accepted' if accept(mauled, t) else 'refused'}")
print(f"untouched result with a tag: {'accepted' if accept(s, t) else 'refused'}")
for name, f in [("message n + 5", lambda: encrypt(n, n + 5)), ("ciphertext 0", lambda: decrypt(n, lam, mu, 0))]:
    try:
        f()
        print(f"{name} refused: no")
    except ValueError:
        print(f"{name} refused: yes")
