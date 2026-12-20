# Textbook RSA with tiny primes. For learning only: never use it to protect anything.

# @step gcd
def gcd(a, b):
    while b:  # @note Euclid's idea: gcd(a, b) is the same as gcd(b, a mod b), until nothing is left over.
        a, b = b, a % b
    return a  # @note The last non-zero number is the greatest common divisor.
# @end

# @step inverse
def mod_inverse(a, m):
    old_r, r = a, m  # @note Remainders of Euclid's algorithm, starting from a and m.
    old_x, x = 1, 0  # @note Tracks how many a's each remainder is made of, so we end with a·x ≡ 1 (mod m).
    while r:
        q = old_r // r  # @note How many times r fits into old_r.
        old_r, r = r, old_r - q * r
        old_x, x = x, old_x - q * x
    return old_x % m if old_r == 1 else None  # @note Only when gcd(a, m) is 1 does an inverse exist. The % m keeps it between 0 and m - 1.
# @end

# @step power
def mod_pow(base, exp, n):
    result = 1
    base %= n  # @note Work with the remainder from the start so numbers stay small.
    while exp:
        if exp & 1:  # @note If this binary digit of the exponent is 1, multiply the answer by the current square.
            result = result * base % n
        base = base * base % n  # @note Square the base: base, base², base⁴, base⁸ and so on, each time mod n.
        exp >>= 1  # @note Move to the next binary digit of the exponent.
    return result
# @end

# @step keys
p, q = 5, 11  # @note Two secret primes. Real ones have over 300 digits each.
n = p * q  # @note The modulus, 55. It is public.
phi = (p - 1) * (q - 1)  # @note 40. How many numbers below n share no factor with n. Only someone who knows p and q can work this out.
e = 3  # @note The public exponent: the smallest odd number that shares no factor with phi.
while gcd(e, phi) != 1:
    e += 2
d = mod_inverse(e, phi)  # @note The private exponent: e·d leaves remainder 1 when divided by phi.
print(f"n={n} phi={phi} e={e} d={d}")
# @end

# @step encrypt
word = "HELLO"
numbers = [ord(c) - 64 for c in word]  # @note A=1 up to Z=26. Every number must be smaller than n.
cipher = [mod_pow(m, e, n) for m in numbers]  # @note The whole lock: raise each number to e, mod n. Only the public key is used.
print("cipher:", *cipher)
# @end

# @step decrypt
plain = "".join(chr(mod_pow(c, d, n) + 64) for c in cipher)  # @note The same move with d. Only the owner of d can do it.
print("plain:", plain)
# @end
