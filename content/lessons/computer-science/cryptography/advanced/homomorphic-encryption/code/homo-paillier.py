from math import gcd

# @step keygen
def keygen(p, q):
    n = p * q
    lam = (p - 1) * (q - 1) // gcd(p - 1, q - 1)  # @note The least common multiple of p-1 and q-1. This is the secret.
    mu = pow(lam, -1, n)  # @note With g = n + 1, the inverse of lambda mod n undoes the factor lambda that decryption leaves behind.
    return n, lam, mu
# @end

# @step encrypt
def encrypt(n, m, r):
    if gcd(r, n) != 1:
        raise ValueError("r shares a factor with n")  # @note A random number with a factor of n would leak that factor.
    n2 = n * n
    return (1 + m * n) * pow(r, n, n2) % n2  # @note (1 + m n) hides m in the "n" part; r to the n hides it behind noise that only the key owner can remove.
# @end

# @step add
def add(n, c1, c2):
    return c1 * c2 % (n * n)  # @note Multiplying two ciphertexts adds the two numbers inside them. The server needs no key for this.
# @end

# @step scale
def scale(n, c, k):
    return pow(c, k, n * n)  # @note Adding a number to itself k times is multiplying by k, so a ciphertext to the power k holds k times the number.
# @end

# @step decrypt
def decrypt(n, lam, mu, c):
    x = pow(c, lam, n * n)  # @note Raising to lambda removes r^n and leaves 1 + (m * lambda) * n.
    return (x - 1) // n * mu % n  # @note L(x) = (x - 1) / n gives m * lambda. Multiplying by mu gives m.
# @end

n, lam, mu = keygen(5, 7)
print(f"n = {n}, n squared = {n * n}, lambda = {lam}, mu = {mu}")
c1 = encrypt(n, 12, 4)
c2 = encrypt(n, 9, 3)
print(f"Enc(12, r=4) = {c1}")
print(f"Enc(9, r=3) = {c2}")
print(f"Enc(12, r=6) = {encrypt(n, 12, 6)}")
s = add(n, c1, c2)
print(f"sum ciphertext = {s}")
print(f"decrypted sum = {decrypt(n, lam, mu, s)}")
d = scale(n, c1, 2)
print(f"twice Enc(12) = {d}, decrypts to {decrypt(n, lam, mu, d)}")
try:
    encrypt(n, 12, 5)
except ValueError as e:
    print(f"r = 5 refused: {e}")
